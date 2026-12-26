import type { Language, Status } from './api';

const en = {
  exit: 'Exit', back: 'Back', yes: 'Yes', no: 'No', cancel: 'Cancel', next: 'Continue', done: 'Done', close: 'Close',
  tryAgain: 'Try again', wait: 'Please wait', delete: 'Delete',

  welcomeTitle: 'Welcome. You are not alone.',
  welcomeBody: 'This app looks like a calculator. Behind it is private help for women: legal information, reporting, and emergency help.',
  privacyTitle: 'Your privacy',
  privacy: [
    'No account, no email and no phone number are needed to use the app.',
    'Your chat is kept only on this phone, in locked form. To answer you, your words and voice are sent to an AI service (Addis AI). Do not write names in the chat.',
    'If you send a report, only caseworkers at the organization that receives it can read it.',
    'Calls, SMS and Telegram messages stay in those apps. Delete them there if someone checks your phone.',
  ],
  forgetTitle: 'If you forget your PIN',
  forgetBody: 'There is no way to get it back. You would have to clear the app’s storage or install the app again, and everything saved in it would be lost.',
  agree: 'I understand',
  pinTitle: 'Choose a 6-digit PIN', pinBody: 'You will type it on the calculator. Choose a number that nobody close to you would guess.',
  pinAgain: 'Type the PIN again', pinDifferent: 'The two PINs were different. Choose again.',
  pinWeak: 'That PIN is easy to guess. Choose another.',
  locationTitle: 'Share your location in an emergency',
  locationBody: 'So we can send your location quickly in an emergency without asking again. It is sent only when you press the emergency button.',
  locationAllow: 'Continue', locationSkip: 'Not now',
  howTitle: 'How to come back', howBody: 'On the calculator, type your 6-digit PIN and press =\n\nTo hide everything, press Exit.', openCalculator: 'Open the calculator',

  homeTitle: 'You are not alone.', homeBody: 'What do you need?',
  emergency: 'Emergency', emergencySub: 'Send my location for help now',
  advisor: 'Legal advisor', advisorSub: 'Ask a question', contact: 'Contact and report', contactSub: 'Call, Telegram, or write',
  myCase: 'My case', myCaseSub: 'Check what is happening', settings: 'Settings',

  confirmEmergency: 'Are you sure you want to send an emergency alert with your location?',
  sending: 'Sending your alert', sendingSub: 'Finding your location. This can take a few seconds.',
  sentTitle: 'Your alert was sent', sentBody: 'Caseworkers are being alerted now. If you can, move to a place with people. You can also call.',
  smsTitle: 'Press Send in your messages', smsBody: 'There is no connection to us, so a message was prepared. It goes only when you press Send. Delete it afterwards if someone checks your phone.',
  smsAgain: 'Open the message again',
  callTitle: 'Please call', callBody: 'The alert could not be sent. Call one of these numbers now.',
  police: 'Police 991', noNumbers: 'No number has been saved yet. Connect to the internet once so the app can save them.',

  offlineTitle: 'This needs the internet', offlineBody: 'You can still send an emergency SMS or call.', offlineSms: 'Emergency SMS', call: 'Call', telegram: 'Telegram',

  chatHello: 'Ask me about your rights or tell me what is happening. I give information, not a final legal decision.',
  chatNoNames: 'Please do not write names here.', chatCommon: 'Common questions', chatPlaceholder: 'Write here', send: 'Send',
  record: 'Speak', recording: 'Listening. Tap to stop.', transcribing: 'Writing down what you said', checkText: 'Check the text, change it if needed, then send.',
  micDenied: 'The microphone is not allowed. You can type instead.', voiceFailed: 'Your voice could not be written down. Try again or type.',
  play: 'Play', stop: 'Stop', loadingVoice: 'Loading', playFailed: 'This could not be played. You can read it.', thinking: 'Writing an answer',
  aiFailed: 'The advisor cannot answer right now. It is not your fault. You can:', writeReport: 'Write a report', getHelp: 'Get help now',
  dangerTitle: 'Are you in danger now?', askReport: 'Would you like to report this?', amharicOnly: 'This could not be translated, so it is in Amharic.',
  reportThis: 'Report', makingDraft: 'Preparing a summary for you',
  understandTitle: 'What this may be', notJudgment: 'This is not a final legal decision. A caseworker will look at it with you.',
  summaryTitle: 'Your summary', summaryBody: 'Read it and change anything that is wrong. Nothing has been sent yet.', approve: 'This is correct',

  callTitle2: 'Call or message', callNote: 'You do not need to give your name. Calls and messages can be seen later on this phone.',
  reportTitle: 'Write a report', beforeTitle: 'Before you write your details',
  before: ['A caseworker at the organization that receives reports (EECMY-DASSC by default) will see what you write, your name, address and phone number.', 'Administrators of this system cannot see them.', 'You can cancel now. Nothing is sent until you press Send report.'],
  whatHappened: 'What happened?', name: 'Your name', address: 'Where you live', phone: 'Your phone number',
  safeContact: 'When and how is it safe to contact you? (optional)', sendReport: 'Send report', required: 'Please fill in this field.', badPhone: 'Check the phone number.',
  sendFailed: 'The report was not sent. What you wrote is still here. Try again.', tooMany: 'Too many tries. Please wait a little and try again.',
  receivedTitle: 'Your report was received', receivedBody: 'You are not alone. A caseworker will read it.', yourCode: 'Your case code',
  codeNote: 'Remember this code. It is also saved inside this app under My case. To check your case, use this code and the PIN you have today.',

  caseBody: 'Type your case code and the PIN you had when you sent the report.', caseCode: 'Case code', casePin: '6-digit PIN', check: 'Check',
  caseNotFound: 'No case matches this code and PIN. Check both. After several wrong tries, wait 15 minutes.', savedCodes: 'Saved on this phone', updated: 'Last change',

  language: 'Language', changePin: 'Change PIN', currentPin: 'Type your PIN now', newPin: 'Choose a new 6-digit PIN', pinWrong: 'That is not your PIN. Try again.',
  pinChanged: 'Your PIN was changed', pinCaseNote: 'Cases you have already sent still open with your old PIN.',
  clearChat: 'Delete my chat', clearChatAsk: 'Delete the whole chat from this phone? This cannot be undone.', clearCodes: 'Delete saved case codes',
  clearCodesAsk: 'Delete the saved case codes? You will need to remember them yourself.', cleared: 'Deleted',
};

export type Strings = typeof en;

const am: Strings = {
  exit: 'ውጣ', back: 'ተመለስ', yes: 'አዎ', no: 'አይ', cancel: 'ሰርዝ', next: 'ቀጥል', done: 'ጨርሻለሁ', close: 'ዝጋ',
  tryAgain: 'እንደገና ሞክሪ', wait: 'እባክሽ ጠብቂ', delete: 'አጥፋ',

  welcomeTitle: 'እንኳን ደህና መጣሽ። ብቻሽን አይደለሽም።',
  welcomeBody: 'ይህ መተግበሪያ የሂሳብ ማስያ ይመስላል። ከጀርባው ለሴቶች የሚሆን የግል እርዳታ አለ፦ የሕግ መረጃ፣ ሪፖርት ማድረጊያ እና የአደጋ ጊዜ እርዳታ።',
  privacyTitle: 'የግል ምስጢርሽ',
  privacy: [
    'ለመጠቀም መመዝገብ፣ ኢሜይል ወይም ስልክ ቁጥር አያስፈልግም።',
    'ውይይትሽ የሚቀመጠው በዚህ ስልክ ላይ ብቻ ተቆልፎ ነው። መልስ ለመስጠት ቃላትሽና ድምፅሽ ወደ አንድ የAI አገልግሎት (Addis AI) ይላካሉ። በውይይቱ ውስጥ ስም አትጻፊ።',
    'ሪፖርት ከላክሽ የሚያነቡት የሚቀበለው ድርጅት የጉዳይ ሠራተኞች ብቻ ናቸው።',
    'የስልክ ጥሪ፣ SMS እና የቴሌግራም መልእክቶች በእነዚያ መተግበሪያዎች ውስጥ ይቀራሉ። ስልክሽን የሚያይ ሰው ካለ ከዚያ አጥፊያቸው።',
  ],
  forgetTitle: 'ፒንሽን ከረሳሽ',
  forgetBody: 'መልሶ ማግኛ መንገድ የለም። የመተግበሪያውን ማከማቻ ማጽዳት ወይም እንደገና መጫን ይኖርብሻል፤ በውስጡ የተቀመጠው ሁሉ ይጠፋል።',
  agree: 'ገብቶኛል',
  pinTitle: 'ባለ 6 አሃዝ ፒን ምረጪ', pinBody: 'በሂሳብ ማስያው ላይ ትጽፊዋለሽ። ቅርብሽ ያለ ሰው የማይገምተውን ቁጥር ምረጪ።',
  pinAgain: 'ፒኑን እንደገና ጻፊ', pinDifferent: 'ሁለቱ ፒኖች አንድ አይደሉም። እንደገና ምረጪ።',
  pinWeak: 'ይህ ፒን በቀላሉ ይገመታል። ሌላ ምረጪ።',
  locationTitle: 'በአደጋ ጊዜ ያለሽበትን ቦታ ማጋራት',
  locationBody: 'በአደጋ ጊዜ እንደገና ሳንጠይቅ ያለሽበትን ቦታ በፍጥነት ለመላክ ነው። የሚላከው የአደጋ ጊዜ ቁልፉን ስትጫኚ ብቻ ነው።',
  locationAllow: 'ቀጥል', locationSkip: 'አሁን አይሆንም',
  howTitle: 'እንዴት ትመለሻለሽ', howBody: 'በሂሳብ ማስያው ላይ ባለ 6 አሃዝ ፒንሽን ጽፈሽ = ን ተጫኚ።\n\nሁሉንም ለመደበቅ ውጣ የሚለውን ተጫኚ።', openCalculator: 'የሂሳብ ማስያውን ክፈት',

  homeTitle: 'ብቻሽን አይደለሽም።', homeBody: 'ምን ትፈልጊያለሽ?',
  emergency: 'አደጋ', emergencySub: 'ለእርዳታ ያለሁበትን ቦታ አሁን ላክ',
  advisor: 'የሕግ አማካሪ', advisorSub: 'ጥያቄ ጠይቂ', contact: 'ማግኘትና ሪፖርት', contactSub: 'ደውይ፣ ቴሌግራም ወይም ጻፊ',
  myCase: 'ጉዳዬ', myCaseSub: 'የት እንደደረሰ እይ', settings: 'ቅንብሮች',

  confirmEmergency: 'ያለሽበትን ቦታ የያዘ የአደጋ ጊዜ ጥሪ መላክ እንደምትፈልጊ እርግጠኛ ነሽ?',
  sending: 'ጥሪሽ እየተላከ ነው', sendingSub: 'ያለሽበትን ቦታ እየፈለግን ነው። ጥቂት ሰከንዶች ሊወስድ ይችላል።',
  sentTitle: 'ጥሪሽ ተልኳል', sentBody: 'የጉዳይ ሠራተኞች አሁን እየተነገራቸው ነው። ከቻልሽ ሰዎች ወዳሉበት ቦታ ሂጂ። መደወልም ትችያለሽ።',
  smsTitle: 'በመልእክትሽ ላይ ላክ የሚለውን ተጫኚ', smsBody: 'ግንኙነት ስለሌለ መልእክት ተዘጋጅቷል። የሚላከው ላክ ስትጫኚ ብቻ ነው። ስልክሽን የሚያይ ሰው ካለ ከዚያ በኋላ አጥፊው።',
  smsAgain: 'መልእክቱን እንደገና ክፈት',
  callTitle: 'እባክሽ ደውይ', callBody: 'ጥሪው ሊላክ አልቻለም። ከእነዚህ ቁጥሮች ወደ አንዱ አሁን ደውይ።',
  police: 'ፖሊስ 991', noNumbers: 'እስካሁን የተቀመጠ ቁጥር የለም። ቁጥሮቹ እንዲቀመጡ አንድ ጊዜ ከኢንተርኔት ጋር ተገናኚ።',

  offlineTitle: 'ይህ ኢንተርኔት ያስፈልገዋል', offlineBody: 'አሁንም የአደጋ ጊዜ SMS መላክ ወይም መደወል ትችያለሽ።', offlineSms: 'የአደጋ ጊዜ SMS', call: 'ደውይ', telegram: 'ቴሌግራም',

  chatHello: 'ስለ መብትሽ ጠይቂኝ ወይም ምን እየሆነ እንደሆነ ንገሪኝ። የምሰጠው መረጃ እንጂ የመጨረሻ የሕግ ውሳኔ አይደለም።',
  chatNoNames: 'እባክሽ እዚህ ስም አትጻፊ።', chatCommon: 'የተለመዱ ጥያቄዎች', chatPlaceholder: 'እዚህ ጻፊ', send: 'ላክ',
  record: 'ተናገሪ', recording: 'እየሰማሁ ነው። ለማቆም ንኪ።', transcribing: 'የተናገርሽው እየተጻፈ ነው', checkText: 'ጽሑፉን አይተሽ ካስፈለገ አስተካክይ፤ ከዚያ ላኪ።',
  micDenied: 'ማይክሮፎኑ አልተፈቀደም። በምትኩ መጻፍ ትችያለሽ።', voiceFailed: 'ድምፅሽ ሊጻፍ አልቻለም። እንደገና ሞክሪ ወይም ጻፊ።',
  play: 'አጫውት', stop: 'አቁም', loadingVoice: 'በመጫን ላይ', playFailed: 'ማጫወት አልተቻለም። ማንበብ ትችያለሽ።', thinking: 'መልስ እየተጻፈ ነው',
  aiFailed: 'አማካሪው አሁን መልስ መስጠት አልቻለም። ጥፋቱ የአንቺ አይደለም። ማድረግ የምትችይው፦', writeReport: 'ሪፖርት ጻፊ', getHelp: 'አሁን እርዳታ አግኚ',
  dangerTitle: 'አሁን አደጋ ላይ ነሽ?', askReport: 'ይህን ሪፖርት ማድረግ ትፈልጊያለሽ?', amharicOnly: 'መተርጎም ስላልተቻለ በአማርኛ ነው።',
  reportThis: 'ሪፖርት', makingDraft: 'ማጠቃለያ እየተዘጋጀልሽ ነው',
  understandTitle: 'ይህ ምን ሊሆን ይችላል', notJudgment: 'ይህ የመጨረሻ የሕግ ውሳኔ አይደለም። የጉዳይ ሠራተኛ ከአንቺ ጋር ያየዋል።',
  summaryTitle: 'ማጠቃለያሽ', summaryBody: 'አንብቢው፤ ስህተት ካለ አስተካክይ። እስካሁን ምንም አልተላከም።', approve: 'ይህ ትክክል ነው',

  callTitle2: 'ደውይ ወይም መልእክት ላኪ', callNote: 'ስምሽን መናገር አያስፈልግም። ጥሪዎችና መልእክቶች በኋላ በዚህ ስልክ ላይ ሊታዩ ይችላሉ።',
  reportTitle: 'ሪፖርት ጻፊ', beforeTitle: 'የግል መረጃሽን ከመጻፍሽ በፊት',
  before: ['ሪፖርት የሚቀበለው ድርጅት (በመደበኛነት EECMY-DASSC) የጉዳይ ሠራተኛ የጻፍሽውን፣ ስምሽን፣ አድራሻሽንና ስልክ ቁጥርሽን ያያል።', 'የዚህ ሥርዓት አስተዳዳሪዎች ሊያዩት አይችሉም።', 'አሁን መሰረዝ ትችያለሽ። ሪፖርት ላክ እስክትጫኚ ድረስ ምንም አይላክም።'],
  whatHappened: 'ምን ተፈጠረ?', name: 'ስምሽ', address: 'የምትኖሪበት ቦታ', phone: 'ስልክ ቁጥርሽ',
  safeContact: 'መቼና እንዴት ብናገኝሽ ደህና ነው? (ግዴታ አይደለም)', sendReport: 'ሪፖርት ላክ', required: 'እባክሽ ይህን ሙይ።', badPhone: 'ስልክ ቁጥሩን አረጋግጪ።',
  sendFailed: 'ሪፖርቱ አልተላከም። የጻፍሽው አሁንም እዚህ አለ። እንደገና ሞክሪ።', tooMany: 'ብዙ ጊዜ ተሞክሯል። ትንሽ ጠብቀሽ እንደገና ሞክሪ።',
  receivedTitle: 'ሪፖርትሽ ደርሷል', receivedBody: 'ብቻሽን አይደለሽም። የጉዳይ ሠራተኛ ያነበዋል።', yourCode: 'የጉዳይ ቁጥርሽ',
  codeNote: 'ይህን ቁጥር አስታውሺ። በዚህ መተግበሪያ ውስጥ ጉዳዬ በሚለው ሥርም ተቀምጧል። ጉዳይሽን ለማየት ይህን ቁጥርና ዛሬ ያለሽን ፒን ተጠቀሚ።',

  caseBody: 'የጉዳይ ቁጥርሽንና ሪፖርቱን ስትልኪ የነበረሽን ፒን ጻፊ።', caseCode: 'የጉዳይ ቁጥር', casePin: 'ባለ 6 አሃዝ ፒን', check: 'እይ',
  caseNotFound: 'ከዚህ ቁጥርና ፒን ጋር የሚስማማ ጉዳይ የለም። ሁለቱንም አረጋግጪ። ብዙ ጊዜ ከተሳሳትሽ 15 ደቂቃ ጠብቂ።', savedCodes: 'በዚህ ስልክ የተቀመጡ', updated: 'የመጨረሻ ለውጥ',

  language: 'ቋንቋ', changePin: 'ፒን ቀይር', currentPin: 'አሁን ያለሽን ፒን ጻፊ', newPin: 'አዲስ ባለ 6 አሃዝ ፒን ምረጪ', pinWrong: 'ይህ ፒንሽ አይደለም። እንደገና ሞክሪ።',
  pinChanged: 'ፒንሽ ተቀይሯል', pinCaseNote: 'ቀደም ብለሽ የላክሻቸው ጉዳዮች የሚከፈቱት በድሮው ፒን ነው።',
  clearChat: 'ውይይቴን አጥፋ', clearChatAsk: 'ሙሉ ውይይቱ ከዚህ ስልክ ይጥፋ? መመለስ አይቻልም።', clearCodes: 'የተቀመጡ የጉዳይ ቁጥሮችን አጥፋ',
  clearCodesAsk: 'የተቀመጡት የጉዳይ ቁጥሮች ይጥፉ? ራስሽ ማስታወስ ይኖርብሻል።', cleared: 'ጠፍቷል',
};

/** Sidama speakers get Amharic buttons until a native speaker supplies a Sidama set (see README). */
export const stringsFor = (language: Language): Strings => (language === 'en' ? en : am);

export const LANGUAGES: [Language, string][] = [['am', 'አማርኛ'], ['sid', 'Sidaamu Afoo'], ['en', 'English']];

const STATUS: Record<'en' | 'am', Record<Status, [string, string]>> = {
  en: {
    New: ['Received', 'A caseworker will look at it soon.'], Accepted: ['Accepted', 'A caseworker has taken your case.'],
    'In progress': ['In progress', 'A caseworker is working on your case.'], Referred: ['Referred', 'Your case was passed to a service that can help.'],
    Closed: ['Closed', 'This case is closed. You can send a new report at any time.'],
  },
  am: {
    New: ['ደርሷል', 'የጉዳይ ሠራተኛ በቅርቡ ያየዋል።'], Accepted: ['ተቀባይነት አግኝቷል', 'የጉዳይ ሠራተኛ ጉዳይሽን ተቀብሏል።'],
    'In progress': ['በሂደት ላይ', 'የጉዳይ ሠራተኛ በጉዳይሽ ላይ እየሠራ ነው።'], Referred: ['ተላልፏል', 'ጉዳይሽ ሊረዳሽ ወደሚችል አገልግሎት ተላልፏል።'],
    Closed: ['ተዘግቷል', 'ይህ ጉዳይ ተዘግቷል። በማንኛውም ጊዜ አዲስ ሪፖርት መላክ ትችያለሽ።'],
  },
};
export const statusText = (status: Status, language: Language) => STATUS[language === 'en' ? 'en' : 'am'][status];
