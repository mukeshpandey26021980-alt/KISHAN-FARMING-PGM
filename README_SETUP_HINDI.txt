KISHAN FARMING PGM — MANAGEMENT APP V3

इस ZIP में शामिल:
- index.html: मोबाइल/कंप्यूटर ऐप UI
- app.js: Firebase login और records
- firebase-config.js: आपके KISHAN-FARMING-PGM Firebase Web App config
- firestore.rules: database security rules
- manifest.json: PWA install metadata

महत्वपूर्ण: यह source package है, अभी आपके Firebase project पर deploy/test नहीं हुआ है। वास्तविक salary या farm accounts डालने से पहले नीचे के steps पूरे करें और test records से जाँचें।

STEP 1 — Firebase Authentication accounts
1. Firebase Console खोलें: https://console.firebase.google.com/project/kishan-farming-pgm
2. Authentication > Sign-in method में Email/Password enable करें।
3. Authentication > Users में इन internal sign-in IDs के लिए अलग-अलग secure passwords से users बनाएँ:
   mukesh.admin@login.kishanfarmingpgm.app
   gaurav@login.kishanfarmingpgm.app
   prem@login.kishanfarmingpgm.app
   gauri@login.kishanfarmingpgm.app
4. इन IDs के बनाए गए हर user का UID नोट करें। पुराने या साझा अस्थायी password का उपयोग न करें।

STEP 2 — Firestore user profiles
Firestore में users collection के अंदर हर Authentication UID के नाम से document होना चाहिए। Fields:
   username: mukesh.admin / gaurav / prem / gauri
   name: संबंधित पूरा नाम (नीचे ठीक spelling)
   role: Mukesh के लिए admin; बाकी के लिए partner
Names:
   Mukesh Kumar Pandey
   Gaurav Kumar
   Prem Shanker Prashad Singh
   Gauri Shanker Prashad Singh
अगर users collection में पहले से profiles हैं, पहले UID और fields मिलाएँ; duplicate documents न बनाएँ।

STEP 3 — Firestore rules
Firebase Console > Firestore Database > Rules में firestore.rules की पूरी सामग्री paste करके Publish करें। इससे users profiles को app से बदलना बंद रहेगा और सिर्फ authenticated admin/partner records पढ़/जोड़ सकेंगे। Records update/delete app में उपलब्ध नहीं हैं।

STEP 4 — GitHub upload
1. ZIP extract करें।
2. GitHub repository खोलें: https://github.com/mukeshpandey26021980-alt/KISHAN-FARMING-PGM
3. Add file > Upload files चुनें।
4. Extract किए गए folder के अंदर की सभी 6 files upload करें (folder के अंदर की files, folder itself नहीं)।
5. Commit changes करें।

STEP 5 — Hosting
GitHub Pages private repository पर plan/visibility के अनुसार उपलब्ध न भी हो सकता है। Firebase Hosting recommended है। Hosting setup/ deploy अलग से करना होगा; अभी app live नहीं है।

LOGIN
Login में पूरा नाम + username + password भरें। Username mapping app में है; Firebase Auth internally synthetic email ID का उपयोग करता है, Gmail inbox की जरूरत नहीं।

APP MODULES
Dashboard, Income/Expense/Investment, Staff Salary, Duck/Sonali Stock, Feed Stock, Mortality, Reports, Partner Investment Summary, Password Change.

सुरक्षा नोट:
- Firebase web apiKey browser app में public config होता है; database सुरक्षा Firestore Rules और Authentication से लागू होती है।
- इस V3 में रिकॉर्ड add किए जा सकते हैं; edit/delete नहीं।
- इस version में PDF export, automated backup, partner invite/account creation और profit-sharing calculation अभी शामिल नहीं हैं।
- किसी भी असली डेटा से पहले चारों logins और permissions अलग-अलग test करें।
