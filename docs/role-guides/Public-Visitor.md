# IPCS Portal — Public visitor

**Starting point:** Public portal landing page.

Public routes refer to the TPO Portal’s 6 November 2026 source snapshot, commit b016421.

## Screens and actions

| Screen | Route | What you do | Backend or staff handoff |
|---|---|---|---|
| Public pages | /about, /placements, /partners, /updates, /openings | Browse About, Outcomes, openings, partners, and available public material. | Public endpoints return published display information. The placement and student workspaces use authenticated routes. |
| Public portfolios | /placements/posters, /placements/media, /partners/all, /partners/media | Open posters, media and partner listings via the public navigation. | The public partner API returns company name, logo and location from Clients. The listing is not a document-status check. |
| Company forms | /corporate-training and /placements | Open the relevant corporate training or hiring inquiry form. | Submission uses the relevant public route with validation and rate limits. |

## Follow-up

- A student who wants to apply follows the authenticated Student Portal workflow.
- A company with an MoU request follows its secure link in the Company Signer guide.

[All role guides](README.md) · [Portal user and technical reference](../IPCS-Portal-User-and-Function-Guide.md) · [Historical API routes](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/server.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

### public/PublicSiteHeader.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 26 | Link | IPCS Global home | onClick () =&gt; setMenuOpen(false) · / | — |
| 29 | button | menuOpen ? 'Close navigation' : 'Open navigation' | onClick () =&gt; setMenuOpen(value =&gt; !value) | — |
| 36 | Link | link.label | onClick () =&gt; setMenuOpen(false) · link.to | — |
| 38 | Link | Hire from us | onClick () =&gt; setMenuOpen(false) · /placements#hire-from-us | — |
| 41 | Link | Employee Login | onClick () =&gt; setMenuOpen(false) · /login | — |

### public/PublicSiteSections.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 247 | div | submitted ? &lt;div className="public-corporate-inquiry-success" role="status"&gt;&lt;span&gt;&lt;CheckCircle size={28} weight="fill" /&gt;&lt;/span&gt;&lt;h3&gt;Thank you for reaching out.&lt;/h3&gt;&lt;p&gt;Y | onMouseDown event =&gt; { if (event.target === event.currentTarget && !submitting) onClose(); } | — |
| 249 | button | Close inquiry form | onClick onClose | Disabled when submitting |
| 250 | button | Done | onClick onClose | submitted |
| 250 | form | Full name * Company / organization * Work email * Phone / WhatsApp Location Training area * ['Industrial Automation', 'PLC & SCADA', 'Robotics', 'Building Management Systems', 'Embedded Systems & IoT', 'Digital | onSubmit submitInquiry | unless submitted |
| 252 | input | name | onChange updateField | unless submitted |
| 253 | input | company | onChange updateField | unless submitted |
| 254 | input | email | onChange updateField | unless submitted |
| 255 | input | phone | onChange updateField | unless submitted |
| 256 | input | location | onChange updateField | unless submitted |
| 257 | select | trainingArea | onChange updateField | unless submitted |
| 258 | input | e.g. 15 participants | onChange updateField | unless submitted |
| 259 | textarea | Share your goals, preferred format, or timeframe. | onChange updateField | unless submitted |
| 261 | input | website | onChange updateField | unless submitted |
| 263 | button | submitting ? 'Sending…' : 'Send inquiry' | Submit enclosing form | unless submitted · Disabled when submitting |
| 301 | button | Submit another request | onClick () =&gt; setSubmitted(false) | submitted |
| 301 | form | Company name * Company website Contact person * Work email * Phone / WhatsApp * Job location Position / role * Course or skills needed * Number of openings * Work mode ['Work at Office', 'Hybrid', 'Remote', 'Fi | onSubmit submitInquiry | unless submitted |
| 303 | input | company | onChange updateField | unless submitted |
| 304 | input | https:// | onChange updateField | unless submitted |
| 305 | input | contactPerson | onChange updateField | unless submitted |
| 306 | input | email | onChange updateField | unless submitted |
| 307 | input | phone | onChange updateField | unless submitted |
| 308 | input | location | onChange updateField | unless submitted |
| 309 | input | position | onChange updateField | unless submitted |
| 310 | input | e.g. Industrial Automation, PLC, SCADA | onChange updateField | unless submitted |
| 311 | input | openingCount | onChange updateField | unless submitted |
| 312 | select | workMode | onChange updateField | unless submitted |
| 313 | input | lastDate | onChange updateField | unless submitted |
| 314 | input | qualification | onChange updateField | unless submitted |
| 315 | input | e.g. Fresher or 1–2 years | onChange updateField | unless submitted |
| 316 | input | salary | onChange updateField | unless submitted |
| 317 | input | genderPreference | onChange updateField | unless submitted |
| 318 | textarea | Describe the work, required skills, and selection process. | onChange updateField | unless submitted |
| 319 | textarea | Preferred interview dates, joining timeline, or anything else we should know. | onChange updateField | unless submitted |
| 321 | input | websiteTrap | onChange updateField | unless submitted |
| 323 | button | submitting ? 'Sending…' : 'Send hiring request' | Submit enclosing form | unless submitted · Disabled when submitting |
| 352 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | profilePhotoUrl |
| 361 | a | Connect | person.linkedin.startsWith('http') ? person.linkedin : `https://${person.linkedin}` | person.linkedin |
| 362 | a | Call | teamPhoneHref(person.phone) | person.phone |
| 363 | a | Email | `mailto:${person.email}` | person.email |
| 364 | a | WhatsApp | teamWhatsappHref(person.phone) | person.phone |
| 415 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | logo |
| 433 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | logo |
| 710 | button | Talk with our team | onClick () =&gt; setCorporateInquiryOpen(true) | page === 'corporate-training' |
| 710 | a | Explore programs | #training-programs | page === 'corporate-training' |
| 740 | Link | Discover IPCS Global | /about | page === 'corporate-training' |
| 753 | button | `Play corporate training video ${index + 1}` | onClick () =&gt; setActiveCorporateVideoKey(video.key) | page === 'corporate-training' · unless activeCorporateVideoKey === video.key |
| 754 | a | Open video | embedUrl | page === 'corporate-training' |
| 766 | button | `View ${photo.group} training photo ${photo.index + 1}` | onClick () =&gt; { setActiveCorporateVideoKey(null); setActiveCorporatePhotoIndex(corporateTrainingPhotos.indexOf(photo)); setCorporatePhotoGalleryOpen(true); } | page === 'corporate-training' |
| 767 | img | — | onError event =&gt; { event.currentTarget.closest('.public-corporate-photo-card')?.classList.add('is-unavailable'); } | page === 'corporate-training' |
| 773 | button | See all photos | onClick () =&gt; { setActiveCorporateVideoKey(null); setActiveCorporatePhotoIndex(null); setCorporatePhotoGalleryOpen(true); } | page === 'corporate-training' |
| 785 | button | Connect with our team | onClick () =&gt; setCorporateInquiryOpen(true) | page === 'corporate-training' |
| 805 | a | Learn more about our Team | #team | ['about', 'all'].includes(page) |
| 891 | Link | Meet our hiring partners | #partners | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page === 'placement' |
| 901 | Link | Explore Talentino media | /placements/media?category=talentino | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) |
| 910 | Link | Explore | target | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) |
| 916 | Link | ← Back to placements | /placements | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · posterGalleryPage |
| 927 | a | poster.name | `${API_BASE}${poster.imageUrl}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · unless postersLoading · unless postersError · unless posters.length === 0 · page === 'placement' |
| 936 | a | poster.name | `${API_BASE}${poster.imageUrl}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · unless postersLoading · unless postersError · unless posters.length === 0 · unless page === 'placement' |
| 942 | Link | See all posters | /placements/posters | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · !postersLoading && !postersError && posterTotal &gt; 6 && page === 'placement' |
| 943 | button | Load more posters | onClick () =&gt; loadMore('posters') | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · !postersLoading && posterGalleryPage && posterNextOffset !== null |
| 949 | Link | label | `${mediaBasePath}?category=${key}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · mediaPage |
| 950 | button | label | onClick () =&gt; { setMediaTab(key); setMediaOpen(true); setMediaItems([]); setMediaLoaded(false); setMediaLoading(true); setMediaError(false); } | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaPage |
| 961 | img | — | onError event =&gt; { const fallback = `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.id)}&sz=w640`; if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; else event.currentTarget.style.display = 'none'; } | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · page = |
| 970 | button | `Play ${item.name}` | onClick () =&gt; !duplicate && openVideo(item) | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · page = |
| 971 | Link | preview | `${mediaBasePath}?category=${placementCategory}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · page = |
| 974 | button | `Play ${item.name}` | onClick () =&gt; openVideo(item) | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · unless |
| 974 | a | — | `${API_BASE}${item.imageUrl}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · unless |
| 977 | Link | See all mediaItems.some(item =&gt; item.mediaType === 'video') ? 'videos' : 'media' | `${mediaBasePath}?category=${placementCategory}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · mediaLoaded && mediaItems.length &gt; 0 && !mediaPage |
| 978 | button | Load more | onClick () =&gt; loadMore('media') | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · mediaPage && mediaLoaded && mediaItems.length &gt; 0 · mediaNextOffset !== null |
| 989 | Link | Client stories | /partners/media?category=clients | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerPreviewPage |
| 989 | Link | Become a partner | /placements#recruiter-partnerships | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerPreviewPage |
| 991 | Link | ← Back to partners | /partners | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · partnerListPage |
| 1016 | Link | See all hiring partners | /partners/all | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerDirectoryPage && partnerCarouselPage && !partnersLoading && !partnersError && partnerTotal &gt; 0 |
| 1017 | Link | See all hiring partners | /partners/all | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerDirectoryPage && !partnerCarouselPage && partnerTotal &gt; partners.length |
| 1018 | Link | View more companies | /partners/all | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · partnerPreviewPage && !partnersLoading && !partnersError |
| 1019 | button | Load more partners | onClick () =&gt; loadMore('partners') | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · partnerDirectoryPage && partnerNextOffset !== null |
| 1027 | Link | ← Back to hiring partners | /partners | partnerMediaPage |
| 1029 | Link | label | `/partners/media?category=${key}` | partnerMediaPage |
| 1035 | button | `Play ${item.name}` | onClick () =&gt; setSelectedVideo(item) | partnerMediaPage · unless mediaLoading \|\| !mediaLoaded · unless mediaError · unless !mediaItems.length · item.mediaType === 'video' |
| 1035 | a | — | `${API_BASE}${item.imageUrl}` | partnerMediaPage · unless mediaLoading \|\| !mediaLoaded · unless mediaError · unless !mediaItems.length · unless item.mediaType === 'video' |
| 1038 | button | Load more | onClick () =&gt; loadMore('media') | partnerMediaPage · mediaLoaded && mediaItems.length &gt; 0 · mediaNextOffset !== null |
| 1058 | a | `Open IZIAR e-magazine ${magazineEditionTitle(magazine.name)}` | magazine.webViewUrl \|\| `https://drive.google.com/file/d/${encodeURIComponent(magazine.id)}/view?usp=sharing` | ['updates', 'all'].includes(page) · unless magazinesLoading · unless magazinesError · magazines.length |
| 1059 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | ['updates', 'all'].includes(page) · unless magazinesLoading · unless magazinesError · magazines.length |
| 1063 | a | Browse all IZIAR editions in Drive | magazineFolderUrl | ['updates', 'all'].includes(page) |
| 1070 | Link | Explore placements | /placements | ['updates', 'all'].includes(page) |
| 1077 | Link | ← Back to placements | /placements#vacancies | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · openingsPage |
| 1078 | input | Search opportunities | onChange event =&gt; setVacancySearch(event.target.value) | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · openingsPage && !vacanciesLoading && !vacanciesError |
| 1097 | Link | See all career opportunities | /openings | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · openingCarouselPage |
| 1098 | Link | Browse all opportunities | /openings | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · placementLandingPage && allOpenings.length &gt; visibleVacancyCount |
| 1102 | CorporateTrainingInquiryModal | — | onClose () =&gt; setCorporateInquiryOpen(false) | corporateInquiryOpen |
| 1103 | div | videoPlaybackError ? &lt;iframe src={`https://drive.google.com/file/d/${encodeURIComponent(selectedVideo.id)}/preview`} title={selectedVideo.name} allow="autoplay; encrypted-media; fullscreen; picture-in-pictur | onClick event =&gt; { if (event.target === event.currentTarget) setSelectedVideo(null); } | selectedVideo |
| 1105 | button | Close video | onClick () =&gt; setSelectedVideo(null) | selectedVideo |
| 1106 | video | selectedVideo.name | onError () =&gt; setVideoPlaybackError(true) | selectedVideo · unless videoPlaybackError |
| 1109 | div | activeCorporatePhotoIndex === null ? &lt;div className="public-corporate-gallery-grid"&gt;{corporateTrainingPhotos.map((photo, index) =&gt; &lt;button type="button" className="public-corporate-gallery-thumb" on | onMouseDown event =&gt; { if (event.target === event.currentTarget) setCorporatePhotoGalleryOpen(false); } | corporatePhotoGalleryOpen |
| 1111 | button | Close photo gallery | onClick () =&gt; setCorporatePhotoGalleryOpen(false) | corporatePhotoGalleryOpen |
| 1113 | button | `Open ${photo.group} photo ${photo.index + 1}` | onClick () =&gt; setActiveCorporatePhotoIndex(index) | corporatePhotoGalleryOpen · activeCorporatePhotoIndex === null |
| 1113 | img | — | onError event =&gt; { event.currentTarget.closest('.public-corporate-gallery-thumb')?.classList.add('is-unavailable'); } | corporatePhotoGalleryOpen · activeCorporatePhotoIndex === null |
| 1114 | button | Previous photo | onClick () =&gt; setActiveCorporatePhotoIndex((activeCorporatePhotoIndex + corporateTrainingPhotos.length - 1) % corporateTrainingPhotos.length) | corporatePhotoGalleryOpen · unless activeCorporatePhotoIndex === null |
| 1114 | button | Next photo | onClick () =&gt; setActiveCorporatePhotoIndex((activeCorporatePhotoIndex + 1) % corporateTrainingPhotos.length) | corporatePhotoGalleryOpen · unless activeCorporatePhotoIndex === null |
| 1114 | button | All photos | onClick () =&gt; setActiveCorporatePhotoIndex(null) | corporatePhotoGalleryOpen · unless activeCorporatePhotoIndex === null |
