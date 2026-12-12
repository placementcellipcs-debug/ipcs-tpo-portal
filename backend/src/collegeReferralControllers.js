const collegeService = require('./mysqlCollegeReferralService');
const assessmentService = require('./mysqlAssessmentAdminService');
const collegeGameRooms = require('./mysqlCollegeGameRoomService');
const { isPortalAdmin } = require('./rolePolicy');

const clean = value => String(value ?? '').trim();
const tokenFrom = req => clean(req.get('x-college-access-token') || req.body?.accessToken);
const branchAssignments = actor => [...new Set([...(Array.isArray(actor?.assignedBranchesArray) ? actor.assignedBranchesArray : []), ...String(actor?.assignedBranches || '').split(/[\n,;]+/), actor?.sittingBranch].map(v => clean(v).toLowerCase()).filter(Boolean))];
const canManage = actor => {
  const role = clean(actor?.role).toUpperCase();
  return isPortalAdmin(actor) || role === 'BM' || role.includes('BRANCH MANAGER') || role.includes('TERRITORY MANAGER') || /(^|[^A-Z0-9])TM([^A-Z0-9]|$)/.test(role);
};
const canAssign = actor => isPortalAdmin(actor);
const safeError = (res, error, fallback) => res.status(error.status || 500).json({ success:false, message:error.message || fallback });

exports.register = async (req,res) => {
  try {
    const result = await collegeService.register(req.body || {});
    return res.status(201).json({ success:true, ...result });
  } catch (error) { return safeError(res,error,'College registration could not be saved.'); }
};

exports.getParticipant = async (req,res) => {
  try {
    const student = await collegeService.resolveToken(tokenFrom(req));
    if (!student) return res.status(401).json({ success:false,message:'This college session has expired. Register again to continue.' });
    return res.json({ success:true, student });
  } catch (error) { return safeError(res,error,'College session could not be loaded.'); }
};

exports.getQuestions = async (req,res) => {
  try {
    const student = await collegeService.resolveToken(tokenFrom(req));
    if (!student) return res.status(401).json({ success:false,message:'This college session has expired. Register again to continue.' });
    const questions = (await assessmentService.listQuestions('aptitude')).filter(q => !/inactive|disabled|draft/i.test(q.status || ''));
    const safeQuestions = questions.map(q => ({ id:q.id,category:q.category,question:q.question,optA:q.optA,optB:q.optB,optC:q.optC,optD:q.optD,level:q.level }));
    return res.json({ success:true, questions:safeQuestions });
  } catch (error) { return safeError(res,error,'The aptitude test is unavailable.'); }
};

exports.submitQuestions = async (req,res) => {
  try {
    const student = await collegeService.resolveToken(tokenFrom(req));
    if (!student) return res.status(401).json({ success:false,message:'This college session has expired. Register again to continue.' });
    const questions = (await assessmentService.listQuestions('aptitude')).filter(q => !/inactive|disabled|draft/i.test(q.status || ''));
    const answerMap = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const selected = questions.filter(q => Object.hasOwn(answerMap,q.id));
    if (!selected.length) return res.status(400).json({ success:false,message:'Answer at least one question before submitting.' });
    const score = selected.reduce((n,q) => n + (clean(answerMap[q.id]).toLowerCase() === clean(q.correct).toLowerCase() ? 1 : 0),0);
    await collegeService.recordActivity(student,'aptitude',score,selected.length,{answered:selected.length});
    return res.json({ success:true,score,total:selected.length,percentage:Math.round(score*100/selected.length) });
  } catch (error) { return safeError(res,error,'Your aptitude result could not be saved.'); }
};

exports.completeActivity = async (req,res) => {
  try {
    const student = await collegeService.resolveToken(tokenFrom(req));
    if (!student) return res.status(401).json({ success:false,message:'This college session has expired. Register again to continue.' });
    const type = clean(req.params.type);
    if (!['gamepal','interactive'].includes(type)) return res.status(404).json({success:false,message:'Activity not found.'});
    if (type === 'gamepal' && req.body?.gameId) {
      const gameId = clean(req.body.gameId).slice(0,120);
      const gameName = clean(req.body.gameName || gameId).slice(0,160);
      const score = Number(req.body.score), accuracy = Number(req.body.accuracy), duration = Number(req.body.duration);
      if (!gameId || !Number.isFinite(score) || score < 0 || score > 100 || (req.body.accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100)) || (req.body.duration != null && (!Number.isFinite(duration) || duration < 0 || duration > 86400))) {
        return res.status(400).json({success:false,message:'The GamePal result is invalid.'});
      }
      await collegeService.recordActivity(student,'gamepal',Math.round(score),100,{gameId,gameName,accuracy:Number.isFinite(accuracy)?Math.round(accuracy):null,duration:Number.isFinite(duration)?Math.round(duration):null,won:Boolean(req.body.won)});
      return res.json({success:true,message:'Your GamePal score has been saved.'});
    }
    const activityName = clean(req.body?.activity).slice(0,120);
    if (!activityName) return res.status(400).json({success:false,message:'Choose an activity first.'});
    const response = clean(req.body?.response).slice(0,2000);
    if (response.length < 5) return res.status(400).json({success:false,message:'Write a short response before submitting this activity.'});
    await collegeService.recordActivity(student,type,1,1,{activity:activityName,response});
    return res.json({success:true,message:'Activity completed. Your participation has been recorded.'});
  } catch (error) { return safeError(res,error,'Activity could not be recorded.'); }
};

async function collegeGameStudent(req, res) {
  const student = await collegeService.resolveToken(tokenFrom(req));
  if (!student) { const error = new Error('This college session has expired. Register again to continue.'); error.status = 401; throw error; }
  return student;
}
exports.listCollegeGames = async (_req,res) => res.json({success:true,games:collegeGameRooms.games});
exports.createCollegeGameRoom = async (req,res) => {
  try { const student=await collegeGameStudent(req,res); const room=await collegeGameRooms.createRoom(student,req.body?.gameId); return res.status(201).json({success:true,room}); }
  catch(error) { return safeError(res,error,'Could not create the GamePal room.'); }
};
exports.getCollegeGameRoom = async (req,res) => {
  try { const student=await collegeGameStudent(req,res); const room=await collegeGameRooms.getRoom(student,req.params.code); return res.json({success:true,room}); }
  catch(error) { return safeError(res,error,'Could not load the GamePal room.'); }
};
exports.joinCollegeGameRoom = async (req,res) => {
  try { const student=await collegeGameStudent(req,res); const room=await collegeGameRooms.joinRoom(student,req.params.code); return res.json({success:true,room}); }
  catch(error) { return safeError(res,error,'Could not join the GamePal room.'); }
};
exports.startCollegeGameRoom = async (req,res) => {
  try { const student=await collegeGameStudent(req,res); const room=await collegeGameRooms.startRoom(student,req.params.code); return res.json({success:true,room}); }
  catch(error) { return safeError(res,error,'Could not start the GamePal room.'); }
};
exports.submitCollegeGameRoomScore = async (req,res) => {
  try { const student=await collegeGameStudent(req,res); const room=await collegeGameRooms.submitScore(student,req.params.code,req.body || {}); return res.json({success:true,room}); }
  catch(error) { return safeError(res,error,'Could not save this GamePal room score.'); }
};

exports.listGroups = async (req,res) => {
  const actor = req.portalUser || {};
  if (!canManage(actor)) return res.status(403).json({success:false,message:'College referrals are available to administrators, Branch Managers, and Territory Managers.'});
  try {
    const groups = await collegeService.listGroups(actor);
    const branches = canAssign(actor) ? await collegeService.listBranchNames() : branchAssignments(actor);
    return res.json({success:true,groups,canAssign:canAssign(actor),branches});
  } catch (error) { return safeError(res,error,'College referrals could not be loaded.'); }
};

exports.assignGroup = async (req,res) => {
  const actor = req.portalUser || {};
  if (!canAssign(actor)) return res.status(403).json({success:false,message:'Only administrators can assign college referral groups to a branch.'});
  try {
    const result = await collegeService.assignGroup(req.params.groupId,req.body?.branch,actor);
    return res.json({success:true,...result});
  } catch (error) { return safeError(res,error,'College referrals could not be assigned.'); }
};
