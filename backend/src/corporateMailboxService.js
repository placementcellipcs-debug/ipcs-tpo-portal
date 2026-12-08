'use strict';

const { google } = require('googleapis');

const MAILBOX_ADDRESS = 'corporate.ipcs@gmail.com';
const GMAIL_READONLY_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

let gmailClientPromise = null;

function missingConfiguration() {
  return !process.env.CORPORATE_GMAIL_CLIENT_ID
    || !process.env.CORPORATE_GMAIL_CLIENT_SECRET
    || !process.env.CORPORATE_GMAIL_REFRESH_TOKEN;
}

async function getGmailClient() {
  if (missingConfiguration()) {
    const error = new Error('Corporate mailbox monitoring is not connected yet. Add the Gmail read-only OAuth settings to the backend environment.');
    error.statusCode = 503;
    throw error;
  }
  if (!gmailClientPromise) {
    gmailClientPromise = (async () => {
      const auth = new google.auth.OAuth2(
        process.env.CORPORATE_GMAIL_CLIENT_ID,
        process.env.CORPORATE_GMAIL_CLIENT_SECRET,
      );
      auth.setCredentials({ refresh_token: process.env.CORPORATE_GMAIL_REFRESH_TOKEN });
      const client = google.gmail({ version: 'v1', auth });
      const profile = await client.users.getProfile({ userId: 'me' });
      const actualAddress = String(profile.data.emailAddress || '').trim().toLowerCase();
      if (actualAddress !== MAILBOX_ADDRESS) {
        const error = new Error(`The connected Gmail account is ${actualAddress || 'unknown'}; this view is restricted to ${MAILBOX_ADDRESS}.`);
        error.statusCode = 503;
        throw error;
      }
      return client;
    })().catch(error => {
      gmailClientPromise = null;
      throw normalizeMailboxError(error);
    });
  }
  return gmailClientPromise;
}

function normalizeMailboxError(error) {
  if (error?.statusCode) return error;
  const message = String(error?.message || error || 'Gmail could not be reached.');
  const normalized = /invalid_grant|invalid credentials|insufficient authentication/i.test(message)
    ? 'Corporate Gmail authorization needs to be reconnected.'
    : 'Corporate Gmail could not be reached. Please retry in a moment.';
  const result = new Error(normalized);
  result.statusCode = Number(error?.code) === 429 || Number(error?.response?.status) === 429 ? 429 : 502;
  return result;
}

function headersFor(message) {
  const headers = message?.payload?.headers || [];
  const values = Object.fromEntries(headers.map(header => [String(header.name || '').toLowerCase(), header.value || '']));
  return {
    from: values.from || '',
    to: values.to || '',
    cc: values.cc || '',
    subject: values.subject || '(no subject)',
    date: values.date || '',
  };
}

function collectAttachments(parts = [], output = []) {
  for (const part of parts) {
    if (part.filename || part.body?.attachmentId) {
      output.push({
        filename: String(part.filename || 'Attachment'),
        mimeType: String(part.mimeType || 'application/octet-stream'),
        size: Number(part.body?.size || 0),
        attachmentId: String(part.body?.attachmentId || ''),
      });
    }
    if (Array.isArray(part.parts)) collectAttachments(part.parts, output);
  }
  return output;
}

function decodeBody(data = '') {
  if (!data) return '';
  return Buffer.from(String(data).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

function collectText(parts = [], mimeType = 'text/plain') {
  const matches = [];
  for (const part of parts) {
    if (part.mimeType === mimeType && part.body?.data) matches.push(decodeBody(part.body.data));
    if (Array.isArray(part.parts)) matches.push(...collectText(part.parts, mimeType));
  }
  return matches.join('\n').trim();
}

function htmlToText(value) {
  return String(value || '')
    .replace(/<\s*(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function listMessages({ folder = 'inbox', query = '', pageToken = '' } = {}) {
  const client = await getGmailClient();
  const selectedFolder = String(folder).toLowerCase() === 'sent' ? 'sent' : 'received';
  const searchText = String(query || '').trim().slice(0, 180);
  const gmailQuery = [selectedFolder === 'sent' ? 'in:sent' : '-in:sent -in:drafts', searchText].filter(Boolean).join(' ');
  const list = await client.users.messages.list({
    userId: 'me',
    q: gmailQuery,
    maxResults: 30,
    ...(pageToken ? { pageToken: String(pageToken).slice(0, 300) } : {}),
  });
  const ids = list.data.messages || [];
  const messages = await Promise.all(ids.map(async item => {
    const result = await client.users.messages.get({
      userId: 'me', id: item.id, format: 'metadata',
      metadataHeaders: ['From', 'To', 'Cc', 'Subject', 'Date'],
    });
    const headers = headersFor(result.data);
    return {
      id: result.data.id,
      threadId: result.data.threadId,
      ...headers,
      snippet: String(result.data.snippet || ''),
      internalDate: result.data.internalDate || '',
      unread: (result.data.labelIds || []).includes('UNREAD'),
      hasAttachments: collectAttachments(result.data.payload?.parts || []).length > 0,
    };
  }));
  return {
    mailbox: MAILBOX_ADDRESS,
    folder: selectedFolder,
    messages,
    resultSizeEstimate: Number(list.data.resultSizeEstimate || 0),
    nextPageToken: list.data.nextPageToken || '',
  };
}

async function getMessage(messageId) {
  const id = String(messageId || '').trim();
  if (!/^[a-zA-Z0-9_-]{8,200}$/.test(id)) {
    const error = new Error('That Gmail message ID is invalid.');
    error.statusCode = 400;
    throw error;
  }
  const client = await getGmailClient();
  const response = await client.users.messages.get({ userId: 'me', id, format: 'full' });
  const message = response.data;
  const parts = message.payload?.parts || [];
  let body = collectText(parts, 'text/plain');
  if (!body && message.payload?.body?.data) body = decodeBody(message.payload.body.data);
  if (!body) body = htmlToText(collectText(parts, 'text/html'));
  if (!body && message.payload?.mimeType === 'text/html' && message.payload?.body?.data) {
    body = htmlToText(decodeBody(message.payload.body.data));
  }
  return {
    id: message.id,
    threadId: message.threadId,
    ...headersFor(message),
    body: String(body || '').slice(0, 120_000),
    attachments: collectAttachments(parts),
    internalDate: message.internalDate || '',
  };
}

async function getAttachment(messageId, attachmentId) {
  const id = String(messageId || '').trim();
  const attachment = String(attachmentId || '').trim();
  if (!/^[a-zA-Z0-9_-]{8,200}$/.test(id) || !/^[a-zA-Z0-9_-]{8,200}$/.test(attachment)) {
    const error = new Error('That Gmail attachment reference is invalid.');
    error.statusCode = 400;
    throw error;
  }
  const client = await getGmailClient();
  const response = await client.users.messages.attachments.get({ userId: 'me', messageId: id, id: attachment });
  const data = String(response.data.data || '').replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(data, 'base64');
}

module.exports = { MAILBOX_ADDRESS, getAttachment, getMessage, listMessages };
