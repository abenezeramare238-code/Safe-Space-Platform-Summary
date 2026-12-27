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
  advisor: 'Legal advisor', advisorSub: 'Ask a question', contact: 'Write a report', contactSub: 'Tell a caseworker what happened',
  myCase: 'My case', myCaseSub: 'Check what is happening', settings: 'Settings',

  confirmEmergency: 'Are you sure you want to send an emergency alert with your location?',
  sending: 'Sending your alert', sendingSub: 'Finding your location. This can take a few seconds.',
  sentTitle: 'Your alert was sent', sentBody: 'Caseworkers are being alerted now. If you can, move to a place with people. You can also call.',
  smsTitle: 'Press Send in your messages', smsBody: 'There is no connection to us, so a message was prepared. It goes only when you press Send. Delete it afterwards if someone checks your phone.',
  smsAgain: 'Open the message again',
  callTitle: 'Please call', callBody: 'The alert could not be sent. Call one of these numbers now.',
  police: 'Police', noNumbers: 'No number has been saved yet. Connect to the internet once so the app can save them.',

  offlineTitle: 'This needs the internet', offlineBody: 'You can still send an emergency SMS or call.', offlineSms: 'Emergency SMS', call: 'Call', telegram: 'Telegram',

  chatHello: 'Ask me about your safety, your rights, reporting, or how to use this app. I answer only from checked information, and it is not a final legal decision.',
  chatNoNames: 'Please do not write names here.', chatCommon: 'Common questions', chatPlaceholder: 'Write here', send: 'Send',
  record: 'Speak', voiceNote: 'Press the microphone to speak instead. An AI service (Addis AI) writes down your words. The recording is not kept.', listening: 'Listening', paused: 'Paused', pause: 'Pause', resume: 'Continue speaking', sendVoice: 'Send my voice', transcribing: 'Writing down what you said', checkText: 'Check the text, change it if needed, then send.',
  micDenied: 'The microphone is not allowed. You can type instead.', nothingHeard: 'Nothing was heard. Speak close to the phone, then press Send.', voiceFailed: 'Your voice could not be written down. Try again or type.',
  play: 'Play', stop: 'Stop', loadingVoice: 'Loading', playFailed: 'This could not be played. You can read it.', thinking: 'Writing an answer',
  aiFailed: 'The advisor cannot answer right now. It is not your fault. You can:', writeReport: 'Write a report', getHelp: 'Get help now',
  dangerTitle: 'Are you in danger now?', askReport: 'Would you like to report this?', amharicOnly: 'This could not be translated, so it is in Amharic.',
  reportThis: 'Report', makingDraft: 'Preparing a summary for you',
  understandTitle: 'What this may be', notJudgment: 'This is not a final legal decision. A caseworker will look at it with you.',
  summaryTitle: 'Your summary', summaryBody: 'Read it and change anything that is wrong. Nothing has been sent yet.', approve: 'This is correct',

  callNote: 'You do not need to give your name. Calls and messages can be seen later on this phone.',
  reportTitle: 'Write a report', beforeTitle: 'Before you write your details',
  before: ['A caseworker at EECMY-DASSC will see what you write, your address and phone number, and your name if you give it.', 'Administrators of this system cannot see them.', 'Nothing is sent until you press Send report. You can still go back.'],
  whatHappened: 'What happened?', name: 'Your name (optional)', address: 'Where you live', phone: 'Your phone number',
  safeContact: 'When and how is it safe to contact you? (optional)', sendReport: 'Send report', required: 'Please fill in this field.', badPhone: 'Check the phone number.',
  sendFailed: 'The report was not sent. What you wrote is still here. Try again.', tooMany: 'Too many tries. Please wait a little and try again.',
  receivedTitle: 'Your report was received', receivedBody: 'You are not alone. A caseworker will read it.', yourCode: 'Your case code',
  codeNote: 'Remember this code. It is also saved inside this app under My case. To check your case, use this code and the PIN you have today.',

  caseBody: 'Type your case code and the PIN you had when you sent the report.', caseCode: 'Case code', casePin: '6-digit PIN', check: 'Check',
  caseNotFound: 'No case matches this code and PIN. Check both. After several wrong tries, wait 15 minutes.', savedCodes: 'Saved on this phone', updated: 'Last change',

  language: 'Language', changePin: 'Change PIN', currentPin: 'Type your PIN now', newPin: 'Choose a new 6-digit PIN', pinWrong: 'That is not your PIN. Try again.',
  pinChanged: 'Your PIN was changed', pinCaseNote: 'If you check an older case by typing its code, use the PIN you had when you sent it.',
  clearChat: 'Delete my chat', clearChatAsk: 'Delete the whole chat from this phone? This cannot be undone.', clearCodes: 'Delete saved case codes',
  clearCodesAsk: 'Delete the saved case codes? You will need to remember them yourself.', cleared: 'Deleted',

  lookTitle: 'Choose a name and icon', lookBody: 'This is how the app looks on your phone. It always opens as a calculator, whatever you choose. If someone may open it, a calculator name is the safest. You can change this later in Settings.',
  lookKind: 'What it looks like', notGiven: 'Not given', lookName: 'Name', lookIcon: 'Icon', lookSetting: 'Name and icon', lookSave: 'Save', lookSaved: 'The name and icon were changed',
  lookClose: 'The app may close when the icon changes. If you do not find it, look for the new name.',
  lookLimited: 'Here the name and icon on the Home screen do not change. They change in the installed Android app.',
  guide: 'Guide', guideNext: 'Next', guideEnd: 'Got it', guideLookTitle: 'Light or dark',
  guideEmergency: 'In danger? Press here, then Yes. Caseworkers get your location at once.',
  guideExit: 'Someone is coming? Press here. You see only the calculator again.',
  guideAdvisor: 'Ask about your safety, your rights or how to report. You can type or speak.',
  guideReport: 'Tell a caseworker what happened. You do not have to give your name.',
  guideCase: 'See what is happening with your report.',
  guideLanguage: 'Choose the language of the app here.',
  guideLook: 'Make the screen dark or light.',
  guideSettings: 'Change your PIN, find contacts, or practise with “See how it works”.',
  tutorialBody: 'It leaves this app. YouTube may keep the video in its history, so remove it there if someone checks your phone.',
  tutorialOpen: 'Open the video', watchVideo: 'Watch the video',
  help: 'Help', helpBody: 'Press a question to read the answer.', helpEmpty: 'Connect to the internet once so the questions can be saved on this phone.', helpMore: 'Did you not find your answer?',
  source: 'From checked information',
  navHome: 'Home', navAdvisor: 'Advice', navContact: 'Report', navCase: 'My case', navSettings: 'Settings',
  appearTitle: 'Appearance', lookSystem: 'Phone setting', lookLight: 'Light', lookDark: 'Dark', switchLook: 'Change light or dark',
  tourTitle: 'See how it works', skip: 'Skip',
  tour1: 'It looks like a calculator', tour1Body: 'It really calculates. Anyone who opens it sees only this. Try a sum.',
  tour2: 'Your PIN opens it', tour2Body: 'Practise here: type 250814, then press =\nYour own PIN will be different.', tour2Done: 'That is how you open the app.',
  tour3: 'Emergency alert', tour3Body: 'Press the red button and confirm. This is practice. Nothing is sent.',
  tourOnline: 'With internet', tourOffline: 'No internet', tourOnlineResult: 'Caseworkers would get your location now.', tourOfflineResult: 'An SMS would go out by itself if you allowed it. If not, your messages app opens and you press Send.',
  tour4: 'You decide what to share', tour4Body: 'Before you give your name, the app says who will see it.', tourAgreed: 'Next you would write your details.',
  tour5: 'Check your case', tour5Body: 'After a report you get a code. Your code and PIN show what is happening. Try it.',

  autoSmsTitle: 'Send the emergency SMS by itself', autoSmsBody: 'Without internet, the app can send your location by SMS as soon as you confirm an emergency. You do not need to open your messages.',
  autoSmsSeen: 'Someone who looks in the phone settings can see that this app may send SMS. The message may also stay in your sent messages. You can change this later in Settings.',
  autoSmsAllow: 'Allow', autoSmsSkip: 'No, I will press Send', autoSmsOn: 'Automatic emergency SMS: on', autoSmsOff: 'Automatic emergency SMS: off',
  autoSmsTurnedOn: 'The emergency SMS will go by itself', autoSmsTurnedOff: 'You will press Send yourself', autoSmsDenied: 'The phone does not allow it yet. Press “Open phone settings”, then Permissions, SMS, Allow. If SMS is grey: first press the three dots at the top, or scroll to the bottom, and choose “Allow restricted settings”. Then come back to this app.', openPhoneSettings: 'Open phone settings',
  smsSentTitle: 'Your SMS was sent', smsSentBody: 'There was no connection to us, so your location went out by SMS. If you can, move to a place with people. You can also call. Delete the message if someone checks your phone.',
  confirmSms: 'Send an emergency SMS with your location now?',
  supportTitle: 'Support and contact', supportSub: 'How it works, contacts, your privacy', contactsTitle: 'Contacts',
  appearSub: 'Language, light or dark, name and icon', modeTitle: 'Light or dark', storageTitle: 'Storage', storageSub: 'Delete my chat or saved codes',
  options: 'Options', view: 'View', edit: 'Edit', typePin: 'Type your PIN to open this case.', previousPage: 'Previous page', nextPage: 'Next page',
  otherCode: 'Check another code', statusOnly: 'There is no written report to show for this case, only its status. An emergency alert carries no text.', caseNotOpened: 'This case could not be opened. If you changed your PIN after sending it, check it below with the old PIN.',
  editNote: 'You can change this until the case is referred or closed. The caseworker will see that you changed it.', editClosed: 'This case is referred or closed, so it can no longer be changed here. To add something, call a caseworker.',
  saveChanges: 'Save changes', changesSaved: 'Your changes were saved', saveFailed: 'The changes were not saved. What you wrote is still here. Try again.',
  removeAsk: 'Remove this case from your phone?', removeNote: 'Caseworkers still have your report and keep working on it. To check it later you need the code and your PIN, so write the code down first.', removeHere: 'Remove from this phone',
  heardAs: 'I heard this language. If it is wrong, choose the right one.',
  status: {
    New: ['Received', 'A caseworker will look at it soon.'], Accepted: ['Accepted', 'A caseworker has taken your case.'],
    'In progress': ['In progress', 'A caseworker is working on your case.'], Referred: ['Referred', 'Your case was passed to a service that can help.'],
    Closed: ['Closed', 'This case is closed. You can send a new report at any time.'],
  } as Record<Status, string[]>,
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
  advisor: 'የሕግ አማካሪ', advisorSub: 'ጥያቄ ጠይቂ', contact: 'ሪፖርት ጻፊ', contactSub: 'የተፈጠረውን ለጉዳይ ሠራተኛ ንገሪ',
  myCase: 'ጉዳዬ', myCaseSub: 'የት እንደደረሰ እይ', settings: 'ቅንብሮች',

  confirmEmergency: 'ያለሽበትን ቦታ የያዘ የአደጋ ጊዜ ጥሪ መላክ እንደምትፈልጊ እርግጠኛ ነሽ?',
  sending: 'ጥሪሽ እየተላከ ነው', sendingSub: 'ያለሽበትን ቦታ እየፈለግን ነው። ጥቂት ሰከንዶች ሊወስድ ይችላል።',
  sentTitle: 'ጥሪሽ ተልኳል', sentBody: 'የጉዳይ ሠራተኞች አሁን እየተነገራቸው ነው። ከቻልሽ ሰዎች ወዳሉበት ቦታ ሂጂ። መደወልም ትችያለሽ።',
  smsTitle: 'በመልእክትሽ ላይ ላክ የሚለውን ተጫኚ', smsBody: 'ግንኙነት ስለሌለ መልእክት ተዘጋጅቷል። የሚላከው ላክ ስትጫኚ ብቻ ነው። ስልክሽን የሚያይ ሰው ካለ ከዚያ በኋላ አጥፊው።',
  smsAgain: 'መልእክቱን እንደገና ክፈት',
  callTitle: 'እባክሽ ደውይ', callBody: 'ጥሪው ሊላክ አልቻለም። ከእነዚህ ቁጥሮች ወደ አንዱ አሁን ደውይ።',
  police: 'ፖሊስ', noNumbers: 'እስካሁን የተቀመጠ ቁጥር የለም። ቁጥሮቹ እንዲቀመጡ አንድ ጊዜ ከኢንተርኔት ጋር ተገናኚ።',

  offlineTitle: 'ይህ ኢንተርኔት ያስፈልገዋል', offlineBody: 'አሁንም የአደጋ ጊዜ SMS መላክ ወይም መደወል ትችያለሽ።', offlineSms: 'የአደጋ ጊዜ SMS', call: 'ደውይ', telegram: 'ቴሌግራም',

  chatHello: 'ስለ ደህንነትሽ፣ ስለ መብትሽ፣ ስለ ሪፖርት ወይም ስለዚህ መተግበሪያ አጠቃቀም ጠይቂኝ። የምመልሰው ከተረጋገጠ መረጃ ብቻ ነው፤ የመጨረሻ የሕግ ውሳኔ አይደለም።',
  chatNoNames: 'እባክሽ እዚህ ስም አትጻፊ።', chatCommon: 'የተለመዱ ጥያቄዎች', chatPlaceholder: 'እዚህ ጻፊ', send: 'ላክ',
  record: 'ተናገሪ', voiceNote: 'ከመጻፍ ይልቅ ለመናገር ማይክሮፎኑን ተጫኚ። የአርቴፊሻል ኢንተለጀንስ አገልግሎት (Addis AI) ንግግርሽን ይጽፋል። ቅጂው አይቀመጥም።', listening: 'እየሰማሁ ነው', paused: 'ቆሟል', pause: 'ለጊዜው አቁም', resume: 'መናገር ቀጥይ', sendVoice: 'ድምፄን ላክ', transcribing: 'የተናገርሽው እየተጻፈ ነው', checkText: 'ጽሑፉን አይተሽ ካስፈለገ አስተካክይ፤ ከዚያ ላኪ።',
  micDenied: 'ማይክሮፎኑ አልተፈቀደም። በምትኩ መጻፍ ትችያለሽ።', nothingHeard: 'ምንም አልተሰማም። ወደ ስልኩ ቀርበሽ ተናገሪ፤ ከዚያ ላክ የሚለውን ተጫኚ።', voiceFailed: 'ድምፅሽ ሊጻፍ አልቻለም። እንደገና ሞክሪ ወይም ጻፊ።',
  play: 'አጫውት', stop: 'አቁም', loadingVoice: 'በመጫን ላይ', playFailed: 'ማጫወት አልተቻለም። ማንበብ ትችያለሽ።', thinking: 'መልስ እየተጻፈ ነው',
  aiFailed: 'አማካሪው አሁን መልስ መስጠት አልቻለም። ጥፋቱ የአንቺ አይደለም። ማድረግ የምትችይው፦', writeReport: 'ሪፖርት ጻፊ', getHelp: 'አሁን እርዳታ አግኚ',
  dangerTitle: 'አሁን አደጋ ላይ ነሽ?', askReport: 'ይህን ሪፖርት ማድረግ ትፈልጊያለሽ?', amharicOnly: 'መተርጎም ስላልተቻለ በአማርኛ ነው።',
  reportThis: 'ሪፖርት', makingDraft: 'ማጠቃለያ እየተዘጋጀልሽ ነው',
  understandTitle: 'ይህ ምን ሊሆን ይችላል', notJudgment: 'ይህ የመጨረሻ የሕግ ውሳኔ አይደለም። የጉዳይ ሠራተኛ ከአንቺ ጋር ያየዋል።',
  summaryTitle: 'ማጠቃለያሽ', summaryBody: 'አንብቢው፤ ስህተት ካለ አስተካክይ። እስካሁን ምንም አልተላከም።', approve: 'ይህ ትክክል ነው',

  callNote: 'ስምሽን መናገር አያስፈልግም። ጥሪዎችና መልእክቶች በኋላ በዚህ ስልክ ላይ ሊታዩ ይችላሉ።',
  reportTitle: 'ሪፖርት ጻፊ', beforeTitle: 'የግል መረጃሽን ከመጻፍሽ በፊት',
  before: ['የEECMY-DASSC የጉዳይ ሠራተኛ የጻፍሽውን፣ አድራሻሽንና ስልክ ቁጥርሽን፣ ስምሽንም ከሰጠሽ ያያል።', 'የዚህ ሥርዓት አስተዳዳሪዎች ሊያዩት አይችሉም።', 'ሪፖርት ላክ እስክትጫኚ ድረስ ምንም አይላክም። አሁንም ወደኋላ መመለስ ትችያለሽ።'],
  whatHappened: 'ምን ተፈጠረ?', name: 'ስምሽ (ግዴታ አይደለም)', address: 'የምትኖሪበት ቦታ', phone: 'ስልክ ቁጥርሽ',
  safeContact: 'መቼና እንዴት ብናገኝሽ ደህና ነው? (ግዴታ አይደለም)', sendReport: 'ሪፖርት ላክ', required: 'እባክሽ ይህን ሙይ።', badPhone: 'ስልክ ቁጥሩን አረጋግጪ።',
  sendFailed: 'ሪፖርቱ አልተላከም። የጻፍሽው አሁንም እዚህ አለ። እንደገና ሞክሪ።', tooMany: 'ብዙ ጊዜ ተሞክሯል። ትንሽ ጠብቀሽ እንደገና ሞክሪ።',
  receivedTitle: 'ሪፖርትሽ ደርሷል', receivedBody: 'ብቻሽን አይደለሽም። የጉዳይ ሠራተኛ ያነበዋል።', yourCode: 'የጉዳይ ቁጥርሽ',
  codeNote: 'ይህን ቁጥር አስታውሺ። በዚህ መተግበሪያ ውስጥ ጉዳዬ በሚለው ሥርም ተቀምጧል። ጉዳይሽን ለማየት ይህን ቁጥርና ዛሬ ያለሽን ፒን ተጠቀሚ።',

  caseBody: 'የጉዳይ ቁጥርሽንና ሪፖርቱን ስትልኪ የነበረሽን ፒን ጻፊ።', caseCode: 'የጉዳይ ቁጥር', casePin: 'ባለ 6 አሃዝ ፒን', check: 'እይ',
  caseNotFound: 'ከዚህ ቁጥርና ፒን ጋር የሚስማማ ጉዳይ የለም። ሁለቱንም አረጋግጪ። ብዙ ጊዜ ከተሳሳትሽ 15 ደቂቃ ጠብቂ።', savedCodes: 'በዚህ ስልክ የተቀመጡ', updated: 'የመጨረሻ ለውጥ',

  language: 'ቋንቋ', changePin: 'ፒን ቀይር', currentPin: 'አሁን ያለሽን ፒን ጻፊ', newPin: 'አዲስ ባለ 6 አሃዝ ፒን ምረጪ', pinWrong: 'ይህ ፒንሽ አይደለም። እንደገና ሞክሪ።',
  pinChanged: 'ፒንሽ ተቀይሯል', pinCaseNote: 'የቆየ ጉዳይን ቁጥሩን ጽፈሽ ስታዪ፣ ስትልኪው የነበረሽን ፒን ተጠቀሚ።',
  clearChat: 'ውይይቴን አጥፋ', clearChatAsk: 'ሙሉ ውይይቱ ከዚህ ስልክ ይጥፋ? መመለስ አይቻልም።', clearCodes: 'የተቀመጡ የጉዳይ ቁጥሮችን አጥፋ',
  clearCodesAsk: 'የተቀመጡት የጉዳይ ቁጥሮች ይጥፉ? ራስሽ ማስታወስ ይኖርብሻል።', cleared: 'ጠፍቷል',

  lookTitle: 'ስምና ምልክት ምረጪ', lookBody: 'መተግበሪያው በስልክሽ ላይ የሚታየው እንዲህ ነው። ምንም ብትመርጪ ሁልጊዜ የሚከፈተው የሂሳብ ማስያ ነው። ሌላ ሰው ሊከፍተው የሚችል ከሆነ የሂሳብ ማስያ ስም ይሻላል። በኋላ በቅንብሮች ውስጥ መቀየር ትችያለሽ።',
  lookKind: 'የሚመስለው', notGiven: 'አልተሰጠም', lookName: 'ስም', lookIcon: 'ምልክት', lookSetting: 'ስምና ምልክት', lookSave: 'አስቀምጥ', lookSaved: 'ስሙና ምልክቱ ተቀይሯል',
  lookClose: 'ምልክቱ ሲቀየር መተግበሪያው ሊዘጋ ይችላል። ካላገኘሽው አዲሱን ስም ፈልጊ።',
  lookLimited: 'እዚህ በስልኩ ገጽ ላይ ያለው ስምና ምልክት አይቀየርም። የሚቀየረው በተጫነው የአንድሮይድ መተግበሪያ ላይ ነው።',
  guide: 'መመሪያ', guideNext: 'ቀጣይ', guideEnd: 'ገባኝ', guideLookTitle: 'ብርሃን ወይም ጨለማ',
  guideEmergency: 'አደጋ ላይ ነሽ? እዚህ ተጫኚ፣ ከዚያ «አዎ» በይ። ያለሽበት ቦታ ወዲያውኑ ለጉዳይ ሠራተኞች ይደርሳል።',
  guideExit: 'ሰው እየመጣ ነው? እዚህ ተጫኚ። ካልኩሌተሩ ብቻ ይታያል።',
  guideAdvisor: 'ስለ ደህንነትሽ፣ ስለ መብትሽ ወይም እንዴት ሪፖርት እንደምታደርጊ ጠይቂ። መጻፍ ወይም መናገር ትችያለሽ።',
  guideReport: 'የሆነውን ለጉዳይ ሠራተኛ ንገሪ። ስምሽን መስጠት ግዴታ አይደለም።',
  guideCase: 'ሪፖርትሽ ምን ላይ እንደደረሰ እዚህ እይ።',
  guideLanguage: 'የመተግበሪያውን ቋንቋ እዚህ ምረጪ።',
  guideLook: 'ገጹን ጨለማ ወይም ብርሃን አድርጊ።',
  guideSettings: 'ፒንሽን ቀይሪ፣ አድራሻዎችን አግኚ፣ ወይም «እንዴት እንደሚሠራ እይ» በሚለው ተለማመጂ።',
  tutorialBody: 'ከዚህ መተግበሪያ ያስወጣሻል። ዩቲዩብ ቪዲዮውን በታሪኩ ውስጥ ሊያስቀምጠው ይችላል፤ ስልክሽን የሚያይ ሰው ካለ ከዚያ አጥፊው።',
  tutorialOpen: 'ቪዲዮውን ክፈት', watchVideo: 'ቪዲዮውን እይ',
  help: 'እርዳታ', helpBody: 'መልሱን ለማንበብ ጥያቄውን ተጫኚ።', helpEmpty: 'ጥያቄዎቹ በዚህ ስልክ እንዲቀመጡ አንድ ጊዜ ከኢንተርኔት ጋር ተገናኚ።', helpMore: 'መልስሽን አላገኘሽም?',
  source: 'ከተረጋገጠ መረጃ',
  navHome: 'መነሻ', navAdvisor: 'ምክር', navContact: 'ሪፖርት', navCase: 'ጉዳዬ', navSettings: 'ቅንብር',
  appearTitle: 'ገጽታ', lookSystem: 'እንደ ስልኩ', lookLight: 'ብርሃን', lookDark: 'ጨለማ', switchLook: 'ብርሃን ወይም ጨለማ ቀይር',
  tourTitle: 'እንዴት እንደሚሠራ እይ', skip: 'ዝለይ',
  tour1: 'የሂሳብ ማስያ ይመስላል', tour1Body: 'በትክክል ያሰላል። የሚከፍተው ሰው ይህን ብቻ ያያል። ሞክሪው።',
  tour2: 'ፒንሽ ይከፍተዋል', tour2Body: 'እዚህ ተለማመጂ፦ 250814 ጻፊና = ን ተጫኚ።\nየአንቺ ፒን የተለየ ይሆናል።', tour2Done: 'መተግበሪያው የሚከፈተው እንደዚህ ነው።',
  tour3: 'የአደጋ ጊዜ ጥሪ', tour3Body: 'ቀዩን ቁልፍ ተጫኚና አረጋግጪ። ይህ ልምምድ ነው። ምንም አይላክም።',
  tourOnline: 'ኢንተርኔት ሲኖር', tourOffline: 'ኢንተርኔት ሳይኖር', tourOnlineResult: 'የጉዳይ ሠራተኞች ያለሽበትን ቦታ አሁን ያገኙ ነበር።', tourOfflineResult: 'ከፈቀድሽ SMS በራሱ ይላክ ነበር። ካልሆነ የመልእክት መተግበሪያሽ ይከፈትና ላክ የሚለውን ትጫኚያለሽ።',
  tour4: 'ምን እንደምታጋሪ አንቺ ትወስኛለሽ', tour4Body: 'ስምሽን ከመስጠትሽ በፊት ማን እንደሚያየው ይነግርሻል።', tourAgreed: 'ቀጥሎ ዝርዝርሽን ትጽፊ ነበር።',
  tour5: 'ጉዳይሽን ተከታተዪ', tour5Body: 'ከሪፖርት በኋላ የጉዳይ ቁጥር ታገኛለሽ። በቁጥሩና በፒንሽ የት እንደደረሰ ታያለሽ። ሞክሪው።',

  autoSmsTitle: 'የአደጋ ጊዜ SMS በራሱ ይላክ', autoSmsBody: 'ኢንተርኔት ከሌለ የአደጋ ጊዜ ጥሪን እንዳረጋገጥሽ መተግበሪያው ያለሽበትን ቦታ በSMS ሊልክ ይችላል። መልእክትሽን መክፈት አያስፈልግሽም።',
  autoSmsSeen: 'የስልኩን ቅንብሮች የሚያይ ሰው ይህ መተግበሪያ SMS መላክ እንደሚችል ሊያይ ይችላል። መልእክቱም በተላኩ መልእክቶች ውስጥ ሊቀር ይችላል። በኋላ በቅንብሮች ውስጥ መቀየር ትችያለሽ።',
  autoSmsAllow: 'ፍቀጂ', autoSmsSkip: 'አይ፣ ላክ የሚለውን ራሴ እጫናለሁ', autoSmsOn: 'በራሱ የሚላክ የአደጋ ጊዜ SMS፦ በርቷል', autoSmsOff: 'በራሱ የሚላክ የአደጋ ጊዜ SMS፦ ጠፍቷል',
  autoSmsTurnedOn: 'የአደጋ ጊዜ SMS በራሱ ይላካል', autoSmsTurnedOff: 'ላክ የሚለውን ራስሽ ትጫኛለሽ', autoSmsDenied: 'ስልኩ እስካሁን አልፈቀደም። «የስልኩን ቅንብሮች ክፈቺ» የሚለውን ተጫኚ፣ ከዚያ ፈቃዶች (Permissions)፣ SMS፣ ፍቀድ (Allow) ምረጪ። SMS ግራጫ ከሆነ፦ መጀመሪያ ከላይ ያሉትን ሦስት ነጥቦች ተጫኚ ወይም ወደ ታች ውረጂና «Allow restricted settings» ምረጪ። ከዚያ ወደዚህ መተግበሪያ ተመለሺ።', openPhoneSettings: 'የስልኩን ቅንብሮች ክፈቺ',
  smsSentTitle: 'SMS ተልኳል', smsSentBody: 'ከእኛ ጋር ግንኙነት ስላልነበረ ያለሽበት ቦታ በSMS ተልኳል። ከቻልሽ ሰዎች ወዳሉበት ቦታ ሂጂ። መደወልም ትችያለሽ። ስልክሽን የሚያይ ሰው ካለ መልእክቱን አጥፊው።',
  confirmSms: 'ያለሽበትን ቦታ የያዘ የአደጋ ጊዜ SMS አሁን ይላክ?',
  supportTitle: 'ድጋፍና ግንኙነት', supportSub: 'እንዴት እንደሚሠራ፣ ስልኮች፣ የግል ምስጢርሽ', contactsTitle: 'ማግኛ ቁጥሮች',
  appearSub: 'ቋንቋ፣ ብርሃን ወይም ጨለማ፣ ስምና ምልክት', modeTitle: 'ብርሃን ወይም ጨለማ', storageTitle: 'ማከማቻ', storageSub: 'ውይይቴን ወይም የተቀመጡ ቁጥሮችን አጥፋ',
  options: 'አማራጮች', view: 'እይ', edit: 'አስተካክይ', typePin: 'ይህን ጉዳይ ለመክፈት ፒንሽን ጻፊ።', previousPage: 'ያለፈው ገጽ', nextPage: 'ቀጣዩ ገጽ',
  otherCode: 'ሌላ የጉዳይ ቁጥር እይ', statusOnly: 'ለዚህ ጉዳይ የሚታይ የተጻፈ ሪፖርት የለም፤ ሁኔታው ብቻ ይታያል። የአደጋ ጥሪ ጽሑፍ የለውም።', caseNotOpened: 'ይህን ጉዳይ መክፈት አልተቻለም። ከላክሽው በኋላ ፒንሽን ቀይረሽ ከሆነ ከታች በድሮው ፒን እይው።',
  editNote: 'ጉዳይሽ እስኪተላለፍ ወይም እስኪዘጋ ድረስ ማስተካከል ትችያለሽ። የጉዳይ ሠራተኛው እንዳስተካከልሽው ያያል።', editClosed: 'ይህ ጉዳይ ስለተላለፈ ወይም ስለተዘጋ ከዚህ በኋላ እዚህ ማስተካከል አይቻልም። የምትጨምሪው ካለ ለጉዳይ ሠራተኛ ደውይ።',
  saveChanges: 'ለውጡን አስቀምጥ', changesSaved: 'ለውጥሽ ተቀምጧል', saveFailed: 'ለውጡ አልተቀመጠም። የጻፍሽው አሁንም እዚህ አለ። እንደገና ሞክሪ።',
  removeAsk: 'ይህ ጉዳይ ከስልክሽ ይጥፋ?', removeNote: 'ሪፖርትሽ በጉዳይ ሠራተኞች ዘንድ ይቆያል፤ ሥራቸውንም ይቀጥላሉ። በኋላ ለማየት የጉዳይ ቁጥሩና ፒንሽ ስለሚያስፈልጉሽ መጀመሪያ ቁጥሩን ጻፊው።', removeHere: 'ከዚህ ስልክ አጥፋ',
  heardAs: 'የሰማሁት በዚህ ቋንቋ ነው። ስህተት ከሆነ ትክክለኛውን ምረጪ።',
  status: {
    New: ['ደርሷል', 'የጉዳይ ሠራተኛ በቅርቡ ያየዋል።'], Accepted: ['ተቀባይነት አግኝቷል', 'የጉዳይ ሠራተኛ ጉዳይሽን ተቀብሏል።'],
    'In progress': ['በሂደት ላይ', 'የጉዳይ ሠራተኛ በጉዳይሽ ላይ እየሠራ ነው።'], Referred: ['ተላልፏል', 'ጉዳይሽ ሊረዳሽ ወደሚችል አገልግሎት ተላልፏል።'],
    Closed: ['ተዘግቷል', 'ይህ ጉዳይ ተዘግቷል። በማንኛውም ጊዜ አዲስ ሪፖርት መላክ ትችያለሽ።'],
  },
};

/** 'status.New.0' for the first text of status.New: how the server names each text. */
export function flatten(value: unknown, path = ''): Record<string, string> {
  if (typeof value === 'string') return { [path]: value };
  return Object.assign({}, ...Object.entries(value as object).map(([k, v]) => flatten(v, path ? `${path}.${k}` : k)));
}

function overlay<T>(value: T, texts: Record<string, string>, path = ''): T {
  if (typeof value === 'string') return (texts[path] ?? value) as T;
  const entries = Object.entries(value as object).map(([k, v]) => [k, overlay(v, texts, path ? `${path}.${k}` : k)]);
  return (Array.isArray(value) ? entries.map(([, v]) => v) : Object.fromEntries(entries)) as T;
}

/** Sidama texts come from the server and are saved on the phone. A missing one stays Amharic. */
export const stringsFor = (language: Language, sidama: Record<string, string> = {}): Strings =>
  language === 'en' ? en : language === 'sid' ? overlay(am, sidama) : am;

export const LANGUAGES: [Language, string][] = [['am', 'አማርኛ'], ['sid', 'Sidaamu Afoo'], ['en', 'English']];
export const SOURCES = { am, en };
