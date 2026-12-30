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
  mathInterceptOrigin: string;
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
    appSubtitle: 'அறிவியல் & கணித வரைபடங்கள் · எளிய ஆஃப்லைன் கற்றல்',
    skipToMain: 'முதன்மைப் பகுதிக்குச் செல்',
    languageLabel: 'மொழி',
    tamilName: 'தமிழ்',
    englishName: 'English',
    contrastLabel: 'தோற்றம்',
    contrastDay: 'பகல்',
    contrastNight: 'இரவு',
    textSizeLabel: 'எழுத்து',
    gateModeLabel: 'நிலை',
    gateDevDraft: 'வரைவு',
    gateStrictStudent: 'மாணவர்',
    homeHeading: 'படி 2 · ஒரு பாடத்தைத் தேர்ந்தெடுக்கவும்',
    homeIntro:
      'ஒவ்வொரு பாடத்திலும் படிப்படியான விளக்கம், ஒலிப்பதிவு மற்றும் பயிற்சி வினாக்கள் உள்ளன.',
    preLessonLangHeading: 'படி 1 · பாட மொழியைத் தேர்ந்தெடுக்கவும்',
    preLessonLangNote:
      'சரிபார்க்கப்பட்ட தமிழ் மற்றும் ஆங்கிலப் பாடங்கள் இணையமின்றி உடனே இயங்கும்.',
    draftBannerTitle: 'முன்னோட்ட நிலை (Draft Preview)',
    draftBannerBody:
      'SHA-256 பாதுகாப்பு சரிபார்க்கப்பட்டது · ஆசிரியர் இறுதி ஒப்புதல் நிலுவையில் உள்ளது.',
    strictBannerTitle: 'மாணவர் பாதுகாப்பு நிலை இயக்கத்தில் உள்ளது',
    strictBannerBody:
      'ஆசிரியர் ஒப்புதல் பெற்ற பாடங்கள் மட்டுமே மாணவர்களுக்குத் திறக்கப்படும்.',
    openLessonBtn: 'பாடத்தைத் தொடங்கு',
    blockedLessonLabel: 'மாணவர் நிலையில் பூட்டப்பட்டுள்ளது',
    shaVerifiedBadge: 'சரிபார்க்கப்பட்டது',
    draftStatusBadge: 'வரைவு முன்னோட்டம்',
    approvedStatusBadge: 'ஆசிரியர் ஒப்புதல்',
    sourceLabel: 'ஆதாரம்',
    allLessonsBtn: 'அனைத்துப் பாடங்கள்',
    overviewBtn: 'பாட அறிமுகம்',
    backBtn: 'பின்செல்',
    overviewHeading: 'பாட அறிமுகம்',
    startGuidedBtn: 'படிப்படியாகக் கற்கத் தொடங்கு',
    resumeGuidedBtn: 'வழிகாட்டப்பட்ட பாதைக்குத் திரும்பு',
    offRouteBadge: 'கிளை / சுதந்திர ஆராய்ச்சி (முதன்மை வழிகாட்டப்பட்ட பாதைக்கு வெளியே)',
    guidedNextLinkLabel: 'அடுத்த படி இணைப்பு:',
    orderedPointsHeading: 'புள்ளிகளின் வரிசைப் பயணம்',
    prevPointBtn: 'முந்தைய புள்ளி',
    nextPointBtn: 'அடுத்த புள்ளி',
    pointStepBadge: 'புள்ளி',
    speakCoordsBtn: 'மதிப்புகளைப் படி',
    jumpToSectionHeading: 'எந்தப் பகுதிக்கும் நேராகச் செல்லவும்',
    jumpToAxesHeading: 'அச்சுகளை ஆராய்க (X மற்றும் Y)',
    jumpToPointsHeading: 'குறிக்கப்பட்ட புள்ளிகளை ஆராய்க',
    dataTableHeading: 'எண் தரவு அட்டவணை',
    showDataTableBtn: 'தரவு அட்டவணையைக் காட்டு',
    hideDataTableBtn: 'தரவு அட்டவணையை மறை',
    englishTermBtn: 'ஆங்கிலச் சொல்லைக் கேள்',
    englishTermAnnouncePrefix: 'ஆங்கிலச் சொல்:',
    whereAmIBtn: 'நான் எங்கே இருக்கிறேன்?',
    whereAmIHeading: 'தற்போதைய இடம் மற்றும் இணைப்புகள்',
    arrivedFromLabel: 'முந்தைய படி:',
    arrivedStartLabel: 'பாட அறிமுகத்திலிருந்து தொடங்கப்பட்டது',
    connectionsSummaryLabel: 'இணைப்புச் சுருக்கம்:',
    axisContextSummaryLabel: 'அச்சு விவரம்:',
    pointContextSummaryLabel: 'புள்ளி மற்றும் போக்கு விவரம்:',
    showSpatialBtn: 'வரைபட இட அமைப்பைக் கேள்',
    hideSpatialBtn: 'வரைபட இட அமைப்பை மறை',
    spatialNoteLabel: 'வரைபட இட அமைப்பு:',
    noSpatialFallbackText:
      'இப்பகுதிக்குச் சரிபார்க்கப்பட்ட இட அமைப்புக் குறிப்பு சேமிக்கப்படவில்லை; உள்வரும் மற்றும் வெளிச்செல்லும் இணைப்புகளைப் பயன்படுத்தவும்.',
    outgoingHeading: 'அடுத்து எங்கு செல்கிறது? (வெளிச்செல்லும் இணைப்புகள்)',
    incomingHeading: 'எங்கிருந்து வருகிறது? (உள்வரும் இணைப்புகள்)',
    noOutgoingText: 'இங்கிருந்து வெளியே செல்லும் இணைப்புகள் எதுவும் இல்லை (முடிவுப் புள்ளி).',
    noIncomingText: 'இங்கு உள்ளே வரும் இணைப்புகள் எதுவும் இல்லை (தொடக்கப் புள்ளி).',
    followOutgoingPrefix: 'அடுத்து:',
    followIncomingPrefix: 'முந்தையது:',
    guidedStepHeading: 'படி',
    prevGuidedBtn: 'முந்தைய படி',
    nextGuidedBtn: 'அடுத்த படி',
    completeCycleBtn: 'சுழற்சியை நிறைவு செய் (தொடக்கத்திற்குத் திரும்பு)',
    cycleCompleteAnnouncement:
      'சுழற்சி முழுமையடைந்தது! நீங்கள் மீண்டும் தொடக்கப் பகுதிக்குத் திரும்பியுள்ளீர்கள்:',
    mathCoordsCardHeading: 'புள்ளியின் கணித மதிப்புகள்',
    mathInvarianceNote:
      'திரை அளவு மாறினாலும் இந்த கணித மதிப்புகள் மாறாது.',
    mathInterceptLabel: 'வெட்டுப்புள்ளி குறிப்பு:',
    mathInterceptOrigin:
      'கோடு தொடக்கப் புள்ளியில் (0, 0) தொடங்குகிறது; எனவே X-வெட்டுப்புள்ளியும் Y-வெட்டுப்புள்ளியும் 0.',
    axisRangeLabel: 'வரம்பு',
    axisUnitLabel: 'அலகு',
    axisDirectionLabel: 'திசை',
    axisTicksLabel: 'அளவுகள்',
    axisSpacingLabel: 'இடைவெளி',
    axisOriginVisibleYes: 'தொடக்கப் புள்ளி (0) வரம்பிற்குள் உள்ளது',
    axisOriginVisibleNo: 'தொடக்கப் புள்ளி (0) வரம்பிற்கு வெளியே உள்ளது',
    unitlessLabel: 'அலகு இல்லை',
    tableCaption: 'சரிபார்க்கப்பட்ட புள்ளிகள் மற்றும் நேரியல் மாற்ற அட்டவணை',
    tablePointCol: 'புள்ளி',
    tableTrendCol: 'போக்கு',
    tableActionCol: 'செயல்',
    tableSelectedBadge: 'தேர்ந்தெடுக்கப்பட்டது',
    inspectPointBtn: 'திற',
    visualStageHeading: 'வரைபடக் காட்சி & Focus Mode',
    focusDimLabel: 'பின்னணி மங்கல்',
    schematicNotice:
      'சரிபார்க்கப்பட்ட ஆயத்தொலைவுகளிலிருந்து தெளிவான வரைபடம் காட்டப்படுகிறது.',
    validatorHeading: 'உருவாக்குநர் கருவி · JSON & SHA-256 பரிசோதகர்',
    validatorIntro:
      'தவறான அல்லது மாற்றப்பட்ட JSON கோப்புகள் பாதுகாப்பாகத் தடுக்கப்படுவதை இங்கே சோதிக்கலாம்.',
    validateCustomBtn: 'JSON சரிபார்',
    loadTamperedDemoBtn: 'மாற்றப்பட்ட JSON சோதனையை இயக்கு',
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
    appSubtitle: 'Science diagrams & math graphs · Simple offline learning',
    skipToMain: 'Skip to main content',
    languageLabel: 'Language',
    tamilName: 'தமிழ்',
    englishName: 'English',
    contrastLabel: 'Theme',
    contrastDay: 'Light',
    contrastNight: 'Night',
    textSizeLabel: 'Text',
    gateModeLabel: 'Mode',
    gateDevDraft: 'Draft Preview',
    gateStrictStudent: 'Student Mode',
    homeHeading: 'Step 2 · Choose a Lesson',
    homeIntro:
      'Each lesson guides you step by step with clear explanations, audio clips, and a practice quiz.',
    preLessonLangHeading: 'Step 1 · Choose Your Lesson Language',
    preLessonLangNote:
      'Human-verified Tamil and English packs run completely offline—no internet or live AI needed.',
    draftBannerTitle: 'Preview Mode Active',
    draftBannerBody:
      'SHA-256 integrity verified · Lessons are open for preview while awaiting final teacher sign-off.',
    strictBannerTitle: 'Student Safety Gate Active',
    strictBannerBody:
      'Only teacher-approved lessons can open in strict student mode.',
    openLessonBtn: 'Start Lesson',
    blockedLessonLabel: 'Locked in Student Mode',
    shaVerifiedBadge: 'Verified',
    draftStatusBadge: 'Draft Preview',
    approvedStatusBadge: 'Teacher Approved',
    sourceLabel: 'Source',
    allLessonsBtn: 'All Lessons',
    overviewBtn: 'Overview',
    backBtn: 'Back',
    overviewHeading: 'Lesson Overview',
    startGuidedBtn: 'Start Step-by-Step Guide',
    resumeGuidedBtn: 'Resume Guided Route',
    offRouteBadge: 'Branch / Free Exploration (Off Main Guided Route)',
    guidedNextLinkLabel: 'Next step connection:',
    orderedPointsHeading: 'Ordered Point Traversal',
    prevPointBtn: 'Previous Point',
    nextPointBtn: 'Next Point',
    pointStepBadge: 'Plotted Point',
    speakCoordsBtn: 'Read Values & Trend',
    jumpToSectionHeading: 'Or Jump Directly to Any Part',
    jumpToAxesHeading: 'Explore Axes (X & Y)',
    jumpToPointsHeading: 'Explore Plotted Points',
    dataTableHeading: 'Data Table',
    showDataTableBtn: 'Show Data Table',
    hideDataTableBtn: 'Hide Data Table',
    englishTermBtn: 'Hear English Scientific Term',
    englishTermAnnouncePrefix: 'English term:',
    whereAmIBtn: 'Where am I?',
    whereAmIHeading: 'Current Position & Connections',
    arrivedFromLabel: 'Previous item:',
    arrivedStartLabel: 'Entered directly from Lesson Overview',
    connectionsSummaryLabel: 'Connections:',
    axisContextSummaryLabel: 'Axis context:',
    pointContextSummaryLabel: 'Coordinates & trend context:',
    showSpatialBtn: 'Read Spatial Layout Note',
    hideSpatialBtn: 'Hide Spatial Layout Note',
    spatialNoteLabel: 'Verified spatial position:',
    noSpatialFallbackText:
      'No human-verified spatial description is stored for this item; navigate using incoming and outgoing connections.',
    outgoingHeading: 'Where It Goes Next (Outgoing)',
    incomingHeading: 'Where It Comes From (Incoming)',
    noOutgoingText: 'No outgoing connections leave this part (end point).',
    noIncomingText: 'No incoming connections enter this part (starting point).',
    followOutgoingPrefix: 'Next:',
    followIncomingPrefix: 'From:',
    guidedStepHeading: 'Guided Step',
    prevGuidedBtn: 'Previous Step',
    nextGuidedBtn: 'Next Step',
    completeCycleBtn: 'Complete Cycle (Return to Start)',
    cycleCompleteAnnouncement:
      'Cycle complete! Returned to the starting component of the loop:',
    mathCoordsCardHeading: 'Verified Point Coordinates',
    mathInvarianceNote:
      'These mathematical values stay exact across any screen size or zoom.',
    mathInterceptLabel: 'Verified intercept note:',
    mathInterceptOrigin:
      'The line starts at the origin (0, 0), so both the X-intercept and the Y-intercept are 0.',
    axisRangeLabel: 'Range',
    axisUnitLabel: 'Unit',
    axisDirectionLabel: 'Direction',
    axisTicksLabel: 'Tick Values',
    axisSpacingLabel: 'Spacing',
    axisOriginVisibleYes: 'Origin (0) visible inside axis range',
    axisOriginVisibleNo: 'Origin (0) outside axis range',
    unitlessLabel: 'Unitless',
    tableCaption: 'Verified plotted coordinates and linear segment trends',
    tablePointCol: 'Point',
    tableTrendCol: 'Trend',
    tableActionCol: 'Action',
    tableSelectedBadge: 'Selected',
    inspectPointBtn: 'Open',
    visualStageHeading: 'Visual Diagram & Focus Mode',
    focusDimLabel: 'Focus Dimming',
    schematicNotice:
      'Rendering calibrated proportional diagram from verified coordinates.',
    validatorHeading: 'Developer Tool · Lesson JSON & SHA-256 Tester',
    validatorIntro:
      'Test malformed or tampered JSON payloads to verify clear error messages and SHA-256 tamper rejection.',
    validateCustomBtn: 'Validate JSON',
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
