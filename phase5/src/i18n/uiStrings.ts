import type {
  AxisDirection,
  DiagramType,
  FocusDimLevel,
  LanguageCode,
  QuizQuestionType,
  SegmentTrend,
} from '../types/lesson.ts';

export interface UiStrings {
  appName: string;
  appSubtitle: string;
  skipToMain: string;
  languageLabel: string;
  tamilName: string;
  englishName: string;
  contrastLabel: string;
  contrastDay: string;
  contrastNight: string;
  textSizeLabel: string;
  gateModeLabel: string;
  gateDevDraft: string;
  gateStrictStudent: string;
  homeHeading: string;
  homeIntro: string;
  preLessonLangHeading: string;
  preLessonLangNote: string;
  draftBannerTitle: string;
  draftBannerBody: string;
  strictBannerTitle: string;
  strictBannerBody: string;
  openLessonBtn: string;
  blockedLessonLabel: string;
  shaVerifiedBadge: string;
  draftStatusBadge: string;
  approvedStatusBadge: string;
  sourceLabel: string;
  allLessonsBtn: string;
  overviewBtn: string;
  backBtn: string;
  overviewHeading: string;
  startGuidedBtn: string;
  resumeGuidedBtn: string;
  offRouteBadge: string;
  guidedNextLinkLabel: string;
  orderedPointsHeading: string;
  prevPointBtn: string;
  nextPointBtn: string;
  pointStepBadge: string;
  speakCoordsBtn: string;
  jumpToSectionHeading: string;
  jumpToAxesHeading: string;
  jumpToPointsHeading: string;
  dataTableHeading: string;
  showDataTableBtn: string;
  hideDataTableBtn: string;
  englishTermBtn: string;
  englishTermAnnouncePrefix: string;
  whereAmIBtn: string;
  whereAmIHeading: string;
  arrivedFromLabel: string;
  arrivedStartLabel: string;
  connectionsSummaryLabel: string;
  axisContextSummaryLabel: string;
  pointContextSummaryLabel: string;
  showSpatialBtn: string;
  hideSpatialBtn: string;
  spatialNoteLabel: string;
  noSpatialFallbackText: string;
  outgoingHeading: string;
  incomingHeading: string;
  noOutgoingText: string;
  noIncomingText: string;
  followOutgoingPrefix: string;
  followIncomingPrefix: string;
  guidedStepHeading: string;
  prevGuidedBtn: string;
  nextGuidedBtn: string;
  completeCycleBtn: string;
  cycleCompleteAnnouncement: string;
  mathCoordsCardHeading: string;
  mathInvarianceNote: string;
  mathInterceptLabel: string;
  axisRangeLabel: string;
  axisUnitLabel: string;
  axisDirectionLabel: string;
  axisTicksLabel: string;
  axisSpacingLabel: string;
  axisOriginVisibleYes: string;
  axisOriginVisibleNo: string;
  unitlessLabel: string;
  tableCaption: string;
  tablePointCol: string;
  tableTrendCol: string;
  tableActionCol: string;
  tableSelectedBadge: string;
  inspectPointBtn: string;
  visualStageHeading: string;
  focusDimLabel: string;
  schematicNotice: string;
  validatorHeading: string;
  validatorIntro: string;
  validateCustomBtn: string;
  loadTamperedDemoBtn: string;
  resetValidatorBtn: string;
  /* Phase 5: Quiz & Targeted Revision */
  startQuizBtn: string;
  navQuizBtn: string;
  resumeQuizNavBtn: string;
  exitQuizBtn: string;
  quizProgressLabel: string;
  quizEmptyText: string;
  quizMcqLegend: string;
  quizOrderingInstructions: string;
  quizPoolHeading: string;
  quizPoolEmptyText: string;
  quizSequenceHeading: string;
  quizSequenceEmptyText: string;
  quizAddStepPrefix: string;
  quizAddedAnnouncement: string;
  quizMovedAnnouncement: string;
  quizRemovedAnnouncement: string;
  quizMoveUpBtn: string;
  quizMoveDownBtn: string;
  quizRemoveStepBtn: string;
  quizClearOrderBtn: string;
  quizSubmitBtn: string;
  quizCorrectHeading: string;
  quizWrongHeading: string;
  quizOrderingMismatchNote: string;
  quizReviseTargetBtn: string;
  quizInspectRelatedBtn: string;
  quizTryAgainBtn: string;
  quizPrevQuestionBtn: string;
  quizNextQuestionBtn: string;
  quizFinishBtn: string;
  quizSummaryHeading: string;
  quizScoreLabel: string;
  quizFirstTryLabel: string;
  quizStatusCorrect: string;
  quizStatusRevised: string;
  quizStatusNeedsReview: string;
  quizStatusUnanswered: string;
  quizRetakeBtn: string;
  revisionBannerHeading: string;
  revisionQuestionLabel: string;
  revisionSpotlightLinkLabel: string;
  returnToQuizBtn: string;
  returnedToQuizAnnouncement: string;
  diagramTypeLabels: Record<DiagramType, string>;
  trendLabels: Record<SegmentTrend, string>;
  axisDirectionLabels: Record<AxisDirection, string>;
  dimLabels: Record<FocusDimLevel, string>;
  quizTypeLabels: Record<QuizQuestionType, string>;
}

export const UI_STRINGS: Record<LanguageCode, UiStrings> = {
  ta: {
    appName: 'வரைபட வழிகாட்டி',
    appSubtitle:
      'அறிவியல் வரைபடங்கள் மற்றும் நேரியல் கணித வரைபடங்களுக்கான TalkBack-முதன்மை கற்றல் தளம்',
    skipToMain: 'முதன்மைப் பகுதிக்குச் செல்',
    languageLabel: 'மொழி',
    tamilName: 'தமிழ் (முதன்மை)',
    englishName: 'English',
    contrastLabel: 'நிற வேறுபாடு',
    contrastDay: 'பகல் தாள்',
    contrastNight: 'இரவு உயர் வேறுபாடு',
    textSizeLabel: 'எழுத்து அளவு',
    gateModeLabel: 'சரிபார்ப்பு நிலை',
    gateDevDraft: 'உருவாக்க வரைவு முன்னோட்டம்',
    gateStrictStudent: 'மாணவர் பாதுகாப்பு நிலை',
    homeHeading: 'பாடத் தொகுப்புகளைத் தேர்ந்தெடுக்கவும்',
    homeIntro:
      'ஒரு பாடத்தைத் தொடங்குவதற்கு முன் மொழியைத் தேர்ந்தெடுத்து, அறிவியல் வரைபடம் அல்லது நேரியல் கணித வரைபடத்தைத் திறக்கவும்.',
    preLessonLangHeading: 'பாட மொழித் தொகுப்புத் தேர்வு (Offline Language Pack)',
    preLessonLangNote:
      'நேரடி AI மொழிபெயர்ப்பு எதுவும் சாதனத்தில் இயங்குவதில்லை. முன்பே சரிபார்க்கப்பட்ட தமிழ் அல்லது ஆங்கிலத் தொகுப்பைத் தேர்ந்தெடுக்கவும்.',
    draftBannerTitle: 'உருவாக்க வரைவு முன்னோட்டம் (Development Draft)',
    draftBannerBody:
      'SHA-256 ஒருமைப்பாடு சரிபார்க்கப்பட்டது. ஆசிரியர் இறுதி ஒப்புதல் நிலுவையில் உள்ளதால் இது உள் சோதனைக்கு மட்டுமே.',
    strictBannerTitle: 'கடுமையான மாணவர் பாதுகாப்பு நிலை இயக்கத்தில் உள்ளது',
    strictBannerBody:
      'ஆசிரியர் ஒப்புதல் பெறாத வரைவு பாடங்கள் மாணவர்களுக்குத் திறக்கப்படாது (verifyLanguagePackApproval).',
    openLessonBtn: 'பாடத்தைத் திற',
    blockedLessonLabel: 'மாணவர் நிலையில் தடுக்கப்பட்டது',
    shaVerifiedBadge: 'SHA-256 சரிபார்க்கப்பட்டது',
    draftStatusBadge: 'வரைவு · ஆசிரியர் ஒப்புதல் நிலுவை',
    approvedStatusBadge: 'ஆசிரியர் ஒப்புதல் பெற்றது',
    sourceLabel: 'பாடநூல் ஆதாரம்',
    allLessonsBtn: 'அனைத்துப் பாடங்கள்',
    overviewBtn: 'பாட அறிமுகம் (Overview)',
    backBtn: 'பின்செல் (Back)',
    overviewHeading: 'பாட அறிமுகம்',
    startGuidedBtn: 'வழிகாட்டப்பட்ட பாதையைத் தொடங்கு',
    resumeGuidedBtn: 'வழிகாட்டப்பட்ட பாதைக்குத் திரும்பு',
    offRouteBadge: 'கிளை / சுதந்திர ஆராய்ச்சி (முதன்மை வழிகாட்டப்பட்ட பாதைக்கு வெளியே)',
    guidedNextLinkLabel: 'வழிகாட்டப்பட்ட அடுத்த இணைப்பு:',
    orderedPointsHeading: 'புள்ளிகளின் வரிசைப் பயணம் (Ordered Point Traversal)',
    prevPointBtn: 'முந்தைய புள்ளி',
    nextPointBtn: 'அடுத்த புள்ளி',
    pointStepBadge: 'குறிக்கப்பட்ட புள்ளி',
    speakCoordsBtn: 'ஆயத்தொலைவு மற்றும் போக்கைப் படி',
    jumpToSectionHeading: 'எந்தப் பகுதிக்கும் நேரடியாகச் செல்லவும்',
    jumpToAxesHeading: 'அச்சுகளை ஆராய்க (X மற்றும் Y அச்சுகள்)',
    jumpToPointsHeading: 'குறிக்கப்பட்ட புள்ளிகளை ஆராய்க',
    dataTableHeading: 'அணுகக்கூடிய எண் தரவு அட்டவணை',
    showDataTableBtn: 'எண் தரவு அட்டவணையைக் காட்டு',
    hideDataTableBtn: 'எண் தரவு அட்டவணையை மறை',
    englishTermBtn: 'ஆங்கில அறிவியல் / கணிதச் சொல்லைக் கேள்',
    englishTermAnnouncePrefix: 'ஆங்கிலச் சொல்:',
    whereAmIBtn: 'நான் எங்கே இருக்கிறேன்? (Where am I?)',
    whereAmIHeading: 'தற்போதைய நிலை மற்றும் திசை வழிகாட்டல்',
    arrivedFromLabel: 'முந்தைய படி:',
    arrivedStartLabel: 'பாட அறிமுகத்திலிருந்து தொடங்கப்பட்டது',
    connectionsSummaryLabel: 'இணைப்புச் சுருக்கம்:',
    axisContextSummaryLabel: 'அச்சு விவரம்:',
    pointContextSummaryLabel: 'புள்ளி மற்றும் போக்கு விவரம்:',
    showSpatialBtn: 'சரிபார்க்கப்பட்ட வரைபட இட அமைப்பைக் கேள் (P1)',
    hideSpatialBtn: 'வரைபட இட அமைப்பை மறை',
    spatialNoteLabel: 'வரைபட இட அமைப்பு:',
    noSpatialFallbackText:
      'இப்பகுதிக்குச் சரிபார்க்கப்பட்ட இட அமைப்புக் குறிப்பு சேமிக்கப்படவில்லை; உள்வரும் மற்றும் வெளிச்செல்லும் இணைப்புகளைப் பயன்படுத்தவும்.',
    outgoingHeading: 'இங்கிருந்து வெளியே செல்லும் இணைப்புகள்',
    incomingHeading: 'இங்கு வந்து சேரும் இணைப்புகள்',
    noOutgoingText: 'இப்பகுதியிலிருந்து வெளியே செல்லும் இணைப்புகள் எதுவும் இல்லை (முடிவுப் புள்ளி).',
    noIncomingText: 'இப்பகுதிக்கு உள்ளே வரும் இணைப்புகள் எதுவும் இல்லை (தொடக்கப் புள்ளி).',
    followOutgoingPrefix: 'அடுத்த இணைப்பு:',
    followIncomingPrefix: 'முந்தைய இணைப்பு:',
    guidedStepHeading: 'வழிகாட்டப்பட்ட வரிசைப் பாதை',
    prevGuidedBtn: 'முந்தைய படி',
    nextGuidedBtn: 'அடுத்த படி',
    completeCycleBtn: 'சுழற்சியை நிறைவு செய் (தொடக்கத்திற்குத் திரும்பு)',
    cycleCompleteAnnouncement:
      'சுழற்சி முழுமையடைந்தது! நீங்கள் மீண்டும் தொடக்கப் பகுதிக்குத் திரும்பியுள்ளீர்கள்:',
    mathCoordsCardHeading: 'சரிபார்க்கப்பட்ட கணித ஆயத்தொலைவுகள்',
    mathInvarianceNote:
      'திரை அளவு மாறினாலும் இந்த கணித மதிப்புகள் ஒருபோதும் மாறாது.',
    mathInterceptLabel: 'வெட்டுப்புள்ளி குறிப்பு:',
    axisRangeLabel: 'அச்சு வரம்பு',
    axisUnitLabel: 'அலகு',
    axisDirectionLabel: 'திசை',
    axisTicksLabel: 'குறிக்கப்பட்ட அளவுகள்',
    axisSpacingLabel: 'இடைவெளி',
    axisOriginVisibleYes: 'தொடக்கப் புள்ளி (0) வரம்பிற்குள் உள்ளது',
    axisOriginVisibleNo: 'தொடக்கப் புள்ளி (0) வரம்பிற்கு வெளியே உள்ளது',
    unitlessLabel: 'அலகு இல்லை',
    tableCaption: 'சரிபார்க்கப்பட்ட புள்ளிகள் மற்றும் நேரியல் மாற்ற அட்டவணை',
    tablePointCol: 'புள்ளி',
    tableTrendCol: 'போக்கு (Trend)',
    tableActionCol: 'செயல்',
    tableSelectedBadge: 'தேர்ந்தெடுக்கப்பட்டது',
    inspectPointBtn: 'புள்ளியைத் திற',
    visualStageHeading: 'குறைந்த பார்வை உதவி வரைபடம் & Focus Mode',
    focusDimLabel: 'Focus Mode பின்னணி மங்கல்',
    schematicNotice:
      'உள்ளூர் NCERT ஸ்கேன் படம் gitignore செய்யப்பட்டுள்ளதால், சரிபார்க்கப்பட்ட ஆயத்தொலைவுகளிலிருந்து துல்லியமான வரைபடம் காட்டப்படுகிறது.',
    validatorHeading: 'JSON & SHA-256 பாதுகாப்பு பரிசோதகர்',
    validatorIntro:
      'தவறான அல்லது மாற்றப்பட்ட JSON கோப்புகள் தெளிவான அணுகக்கூடிய பிழைச் செய்தியுடன் தடுக்கப்படுவதை இங்கே சோதிக்கலாம்.',
    validateCustomBtn: 'JSON கோப்புகளைச் சரிபார்',
    loadTamperedDemoBtn: 'மாற்றப்பட்ட (Tampered) JSON சோதனையை இயக்கு',
    resetValidatorBtn: 'மீட்டமை',
    startQuizBtn: 'வினாடி வினாவைத் தொடங்கு (Quiz)',
    navQuizBtn: 'வினாடி வினா',
    resumeQuizNavBtn: 'வினாடி வினாவைத் தொடர்',
    exitQuizBtn: 'பாடத்திற்குத் திரும்பு',
    quizProgressLabel: 'வினா',
    quizEmptyText: 'இந்தப் பாடத்தில் வினாக்கள் எதுவும் இல்லை.',
    quizMcqLegend: 'சரியான விடையைத் தேர்ந்தெடுத்து சரிபார் பொத்தானை அழுத்தவும்',
    quizOrderingInstructions:
      'கீழே உள்ள உறுப்புகளைச் சரியான வரிசையில் ஒன்றன்பின் ஒன்றாகச் சேர்க்கவும். சேர்ந்த பின் மேலே / கீழே நகர்த்தலாம் அல்லது நீக்கலாம்.',
    quizPoolHeading: 'சேர்க்க வேண்டிய உறுப்புகள்',
    quizPoolEmptyText: 'அனைத்து உறுப்புகளும் வரிசையில் சேர்க்கப்பட்டுவிட்டன.',
    quizSequenceHeading: 'நீங்கள் அமைத்த வரிசை',
    quizSequenceEmptyText: 'இன்னும் எந்த உறுப்பும் தேர்ந்தெடுக்கப்படவில்லை. மேலிருந்து முதல் உறுப்பைத் தேர்ந்தெடுக்கவும்.',
    quizAddStepPrefix: 'வரிசையில் சேர்:',
    quizAddedAnnouncement: 'வரிசையில் சேர்க்கப்பட்டது:',
    quizMovedAnnouncement: 'புதிய இடத்திற்கு நகர்த்தப்பட்டது:',
    quizRemovedAnnouncement: 'வரிசையிலிருந்து நீக்கப்பட்டது:',
    quizMoveUpBtn: 'மேலே',
    quizMoveDownBtn: 'கீழே',
    quizRemoveStepBtn: 'நீக்கு',
    quizClearOrderBtn: 'வரிசையை மீட்டமை',
    quizSubmitBtn: 'விடையைச் சரிபார்',
    quizCorrectHeading: 'சரியான விடை!',
    quizWrongHeading: 'மீள் பார்வை தேவை (Targeted Revision)',
    quizOrderingMismatchNote: 'முதல் வரிசை வேறுபாடு கண்டறியப்பட்ட படி:',
    quizReviseTargetBtn: 'தவறவிட்ட இணைப்பு / புள்ளியைப் பாடத்தில் பார்',
    quizInspectRelatedBtn: 'தொடர்புடைய பகுதியைப் பாடத்தில் பார்',
    quizTryAgainBtn: 'மீண்டும் முயற்சி செய்',
    quizPrevQuestionBtn: 'முந்தைய வினா',
    quizNextQuestionBtn: 'அடுத்த வினா',
    quizFinishBtn: 'முடிவுகளைப் பார்',
    quizSummaryHeading: 'வினாடி வினா முடிவுகள் மற்றும் மீள் பார்வை',
    quizScoreLabel: 'தற்போதைய மதிப்பெண்:',
    quizFirstTryLabel: 'முதல் முயற்சியில் சரியானவை:',
    quizStatusCorrect: 'முதல் முயற்சியில் சரி',
    quizStatusRevised: 'மீள் பார்வைக்குப் பின் சரி',
    quizStatusNeedsReview: 'மீள் பார்வை தேவை',
    quizStatusUnanswered: 'பதிலளிக்கப்படவில்லை',
    quizRetakeBtn: 'வினாடி வினாவை மீண்டும் தொடங்கு',
    revisionBannerHeading: 'இலக்கு மீள் பார்வை (Targeted Revision)',
    revisionQuestionLabel: 'மீள் பார்வை வினா:',
    revisionSpotlightLinkLabel: 'கவனிக்க வேண்டிய இணைப்பு / கோட்டுத் துண்டு:',
    returnToQuizBtn: 'வினாவிற்குத் திரும்பு',
    returnedToQuizAnnouncement: 'வினாடி வினாவிற்குத் திரும்பியுள்ளீர்கள்:',
    diagramTypeLabels: {
      chain: 'அறிவியல் வரைபடம் · தொடர் பாதை (Chain)',
      loop: 'அறிவியல் வரைபடம் · சுழற்சிப் பாதை (Loop)',
      branching: 'அறிவியல் வரைபடம் · கிளைப் பாதை',
      structure: 'அறிவியல் அமைப்பு வரைபடம்',
      linear_cartesian: 'நேரியல் கார்டீசியன் கணித வரைபடம்',
    },
    trendLabels: {
      increasing: 'அதிகரிக்கிறது (Increasing)',
      decreasing: 'குறைகிறது (Decreasing)',
      constant: 'மாறிலி (Constant)',
    },
    axisDirectionLabels: {
      left_to_right: 'இடமிருந்து வலம்',
      right_to_left: 'வலமிருந்து இடம்',
      bottom_to_top: 'கீழிருந்து மேல்',
      top_to_bottom: 'மேலிருந்து கீழ்',
    },
    dimLabels: {
      off: 'இல்லை (Off)',
      low: 'குறைவு (Low)',
      medium: 'நடுத்தரம் (Medium)',
      high: 'அதிகம் (High)',
    },
    quizTypeLabels: {
      direct: 'நேரடித் தொடர்பு வினா (Direct)',
      two_step: 'இரு-படித் தொடர்பு வினா (Two-Step)',
      reverse: 'பின்னோக்குத் தொடர்பு வினா (Reverse)',
      ordering: 'வரிசைப்படுத்தும் வினா (Ordering)',
    },
  },
  en: {
    appName: 'Diagram Walkthrough',
    appSubtitle:
      'TalkBack-first offline exploration for NCERT science diagrams and linear mathematical graphs',
    skipToMain: 'Skip to main content',
    languageLabel: 'Language',
    tamilName: 'தமிழ் (Tamil)',
    englishName: 'English',
    contrastLabel: 'Contrast',
    contrastDay: 'Day Paper',
    contrastNight: 'Night High-Contrast',
    textSizeLabel: 'Text Size',
    gateModeLabel: 'Verification Gate',
    gateDevDraft: 'Dev Draft Preview',
    gateStrictStudent: 'Strict Student Gate',
    homeHeading: 'Choose a Learning Module',
    homeIntro:
      'Select your approved language pack first, then explore sequential biological diagrams, cyclic loops, or calibrated linear Cartesian graphs.',
    preLessonLangHeading: 'Choose Approved Offline Language Pack Before Starting',
    preLessonLangNote:
      'Zero live AI translation runs on device. Switching loads the pre-verified Tamil or English offline language pack.',
    draftBannerTitle: 'Development Draft Preview Mode',
    draftBannerBody:
      'Canonical SHA-256 hashes are verified. Because teacher sign-off is still pending, drafts open for internal testing only.',
    strictBannerTitle: 'Strict Student Approval Gate Active',
    strictBannerBody:
      'Unapproved draft lessons and unresolved review flags are blocked from opening in student mode (verifyLanguagePackApproval).',
    openLessonBtn: 'Open Module',
    blockedLessonLabel: 'Blocked in Student Mode',
    shaVerifiedBadge: 'SHA-256 Verified',
    draftStatusBadge: 'Draft · Pending Teacher Sign-off',
    approvedStatusBadge: 'Teacher Approved',
    sourceLabel: 'Textbook Source',
    allLessonsBtn: 'All Modules',
    overviewBtn: 'Overview',
    backBtn: 'Back',
    overviewHeading: 'Lesson Overview',
    startGuidedBtn: 'Start Guided Route',
    resumeGuidedBtn: 'Resume Guided Route',
    offRouteBadge: 'Branch / Free Exploration (Off Main Guided Route)',
    guidedNextLinkLabel: 'Next guided relationship:',
    orderedPointsHeading: 'Ordered Plotted-Point Traversal',
    prevPointBtn: 'Previous Point',
    nextPointBtn: 'Next Point',
    pointStepBadge: 'Plotted Point',
    speakCoordsBtn: 'Announce Coordinates & Trend',
    jumpToSectionHeading: 'Jump Directly to Any Part',
    jumpToAxesHeading: 'Explore Coordinate Axes (X & Y)',
    jumpToPointsHeading: 'Explore Plotted Points',
    dataTableHeading: 'Accessible Numerical Data Table',
    showDataTableBtn: 'Show Numerical Data Table',
    hideDataTableBtn: 'Hide Numerical Data Table',
    englishTermBtn: 'Read English Scientific / Mathematical Term',
    englishTermAnnouncePrefix: 'English term:',
    whereAmIBtn: 'Where am I?',
    whereAmIHeading: 'Current Position & Connections',
    arrivedFromLabel: 'Previous item:',
    arrivedStartLabel: 'Entered directly from Lesson Overview',
    connectionsSummaryLabel: 'Connections:',
    axisContextSummaryLabel: 'Axis context:',
    pointContextSummaryLabel: 'Coordinates & trend context:',
    showSpatialBtn: 'Read Verified Spatial Position (P1 On-Demand)',
    hideSpatialBtn: 'Hide Verified Spatial Position',
    spatialNoteLabel: 'Verified spatial position:',
    noSpatialFallbackText:
      'No human-verified spatial description is stored for this item; navigate using incoming and outgoing connections.',
    outgoingHeading: 'Outgoing Connections from Here',
    incomingHeading: 'Incoming Connections to Here',
    noOutgoingText: 'No outgoing connections leave this part (terminal node).',
    noIncomingText: 'No incoming connections enter this part (starting node).',
    followOutgoingPrefix: 'Follow outgoing:',
    followIncomingPrefix: 'Follow incoming from:',
    guidedStepHeading: 'Guided Route Progress',
    prevGuidedBtn: 'Previous Step',
    nextGuidedBtn: 'Next Step',
    completeCycleBtn: 'Complete Cycle (Return to Start)',
    cycleCompleteAnnouncement:
      'Cycle complete! Returned to the starting component of the loop:',
    mathCoordsCardHeading: 'Verified Mathematical Coordinates',
    mathInvarianceNote:
      'Mathematical coordinates remain permanently fixed across screen resizing and zoom.',
    mathInterceptLabel: 'Verified intercept note:',
    axisRangeLabel: 'Axis Range',
    axisUnitLabel: 'Unit',
    axisDirectionLabel: 'Direction',
    axisTicksLabel: 'Labelled Tick Values',
    axisSpacingLabel: 'Tick Spacing',
    axisOriginVisibleYes: 'Origin (0) visible inside axis range',
    axisOriginVisibleNo: 'Origin (0) outside axis range',
    unitlessLabel: 'Unitless',
    tableCaption: 'Verified plotted coordinates and linear segment trends',
    tablePointCol: 'Point',
    tableTrendCol: 'Segment Trend',
    tableActionCol: 'Action',
    tableSelectedBadge: 'Selected',
    inspectPointBtn: 'Inspect Point',
    visualStageHeading: 'Low-Vision Visual Companion & Focus Mode',
    focusDimLabel: 'Focus Mode Surrounding Dimming',
    schematicNotice:
      'Raw NCERT scan is gitignored locally; rendering calibrated proportional diagram from verified coordinates.',
    validatorHeading: 'Lesson JSON & SHA-256 Integrity Tester',
    validatorIntro:
      'Test malformed or tampered JSON payloads to verify clear error messages and SHA-256 tamper rejection.',
    validateCustomBtn: 'Validate Custom JSON',
    loadTamperedDemoBtn: 'Simulate Tampered Coordinate Attack',
    resetValidatorBtn: 'Reset',
    startQuizBtn: 'Start Comprehension Quiz',
    navQuizBtn: 'Quiz',
    resumeQuizNavBtn: 'Resume Quiz',
    exitQuizBtn: 'Back to Lesson',
    quizProgressLabel: 'Question',
    quizEmptyText: 'No quiz questions are available in this lesson package.',
    quizMcqLegend: 'Select one answer choice, then activate Check Answer',
    quizOrderingInstructions:
      'Tap items below in order to build your sequence. Use Move Up, Move Down, or Remove to adjust any step.',
    quizPoolHeading: 'Available Items to Add',
    quizPoolEmptyText: 'All items have been placed into your sequence.',
    quizSequenceHeading: 'Your Current Sequence',
    quizSequenceEmptyText: 'No steps added yet. Select the first step from Available Items above.',
    quizAddStepPrefix: 'Add step:',
    quizAddedAnnouncement: 'Added to sequence:',
    quizMovedAnnouncement: 'Moved step to position:',
    quizRemovedAnnouncement: 'Removed from sequence:',
    quizMoveUpBtn: 'Move Up',
    quizMoveDownBtn: 'Move Down',
    quizRemoveStepBtn: 'Remove',
    quizClearOrderBtn: 'Clear Order',
    quizSubmitBtn: 'Check Answer',
    quizCorrectHeading: 'Correct Answer!',
    quizWrongHeading: 'Review Recommended (Targeted Revision)',
    quizOrderingMismatchNote: 'First step that needs reordering: position',
    quizReviseTargetBtn: 'Revise Missed Relationship / Point in Diagram',
    quizInspectRelatedBtn: 'Inspect Related Part in Diagram',
    quizTryAgainBtn: 'Try Again',
    quizPrevQuestionBtn: 'Previous Question',
    quizNextQuestionBtn: 'Next Question',
    quizFinishBtn: 'View Quiz Summary',
    quizSummaryHeading: 'Quiz Summary & Targeted Revision',
    quizScoreLabel: 'Resolved Questions:',
    quizFirstTryLabel: 'Correct on First Attempt:',
    quizStatusCorrect: 'Correct on first try',
    quizStatusRevised: 'Corrected after revision',
    quizStatusNeedsReview: 'Needs revision',
    quizStatusUnanswered: 'Not answered yet',
    quizRetakeBtn: 'Retake Quiz',
    revisionBannerHeading: 'Targeted Quiz Revision Spotlight',
    revisionQuestionLabel: 'Revising question:',
    revisionSpotlightLinkLabel: 'Highlighted relationship / segment:',
    returnToQuizBtn: 'Return to Quiz Question',
    returnedToQuizAnnouncement: 'Returned to quiz question:',
    diagramTypeLabels: {
      chain: 'Science Diagram · Sequential Chain',
      loop: 'Science Diagram · Cyclic Loop',
      branching: 'Science Diagram · Branching Path',
      structure: 'Science Diagram · Anatomical Structure',
      linear_cartesian: 'Mathematical Graph · Linear Cartesian',
    },
    trendLabels: {
      increasing: 'Increasing',
      decreasing: 'Decreasing',
      constant: 'Constant',
    },
    axisDirectionLabels: {
      left_to_right: 'Left to right',
      right_to_left: 'Right to left',
      bottom_to_top: 'Bottom to top',
      top_to_bottom: 'Top to bottom',
    },
    dimLabels: {
      off: 'Off',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    quizTypeLabels: {
      direct: 'Direct Relationship',
      two_step: 'Two-Step Reasoning',
      reverse: 'Reverse Lookup',
      ordering: 'Sequence Ordering',
    },
  },
};
