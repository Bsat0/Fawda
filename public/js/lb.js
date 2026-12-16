/* Fawda in Lebanese (Arabizi). Turned on with the EN / Lebnene switch, saved per device.
   Pages stay written in English; this swaps the words on screen, including anything drawn later. */
(function () {
  let lang = 'en';
  try { lang = localStorage.getItem('fw_lang') === 'lb' ? 'lb' : 'en'; } catch (e) { /* private mode */ }
  window.FW_LANG = lang;

  /* exact phrases (spaces squeezed, trimmed) */
  const T = {
    // ---------- home ----------
    'Fawda — party games for loud nights': 'Fawda — le3eb la sahrat el fawda',
    'Party games for loud nights. The TV runs the game, everyone plays on their phone.': 'Le3eb la sahrat el 3aj2a. El TV byemsik el le3be, w kel wa7ad byel3ab 3a telephono.',
    'Got a PIN?': 'Ma3ak el PIN?',
    "It's on the big screen.": 'Mektoub 3al shashe el kbire. Ballesh fatte7 3younak.',
    'Jump in': 'Fout!',
    'Host a game': 'Fawwet le3be',
    'Host login': 'Dkhoul el host',
    'Your dashboard': 'Lawe7tak',
    'Tap to say hi': 'Da22 la ysallem',
    'Ten ways to ruin a friendship': '3ashr tor2 la tkhasser s7abak',
    'Lie, vote, act, draw, guess. Play one, or all ten in one night.': 'Kezzib, sawwet, massel, rsom, 7azzer. El3ab wa7de, aw el 3ashra bi sahra wa7de (w ma tnem).',
    'How a night works': 'Kif btemshe el sahra',
    "No app to install, and players don't need an account.": 'Ma fi app tnazzla, w ma 7ada baddo account. Metl ma btfout 3a beit teta: bala maw3ad.',
    'Open a game on the TV': 'Ftah le3be 3al TV',
    'The host picks a game on a laptop or TV. A PIN and a QR code appear.': 'El host byekhtar le3be 3al laptop aw el TV. Byetla3 PIN w QR code.',
    'Everyone joins on their phone': 'Kel wa7ad byfout 3a telephono',
    'Scan the code or type the PIN here, then pick a name and a character.': 'Scan el code aw ekteb el PIN hon, ba3den na22e esm w shakhsiye.',
    'Play and argue': 'El3abo w tkhenna2o',
    'Answer, vote and bluff. The leaderboard shows after every round.': 'Jaweb, sawwet w kezzib. El tartib byetla3 ba3d kel jawle, w ma 7ada bi2bal bel natije.',
    'Host login': 'Dkhoul el host',
    'A game PIN has 6 numbers.': 'El PIN 6 ar2am ya habibi, mish raqam telephon khaltak.',
    'A PIN has 6 numbers.': 'El PIN 6 ar2am.',
    'No game with that PIN. Check the number on the big screen.': 'Ma fi le3be b hal PIN. Tallaa3 mnih 3al shashe, ma tkoun 3am te2ra bala nadadet.',
    'Game PIN or challenge code': 'PIN el le3be aw code el ta7adde',
    // ---------- languages ----------
    'Sound on': 'El sot shaghal', 'Sound off': 'Sakket', 'Sound on or off': 'Sot aw la2',
    // ---------- nav + common ----------
    'Dashboard': 'Lawe7a', 'Library': 'Maktabe', 'Quiz library': 'Maktabet el quizzet', 'New quiz': 'Quiz jdid', '＋ New quiz': '＋ Quiz jdid',
    'Log in': 'Fout', 'Log out': 'Tla3', 'Profile': 'Profile', 'Settings': 'Settings', 'Home': 'El beit',
    'Join a game': 'Fout 3a le3be', '🎮 Join a game': '🎮 Fout 3a le3be', 'Join': 'Fout', 'Join the game': 'Fout 3al le3be',
    'Loading…': '3am ye7mal… shway shway 3layna', 'Reconnecting…': '2at3et… 3am nerja3 nesbok', 'Connecting…': '3am nesbok…',
    'Something went wrong.': 'Sar shi ghalat. Mish nehna, akid el moteur.',
    'Could not reach the server. Check your internet connection.': 'Ma 3am nousal 3al server. Shayyek 3al internet, yemken 2at3et.',
    'Please try again.': 'Jarreb kamen marra.',
    'Cancel': 'Balla', 'Close': 'Sakker', 'Continue': 'Kammel', 'Done': 'Khalas', 'Delete': 'Em7i', 'Edit': '3addel', 'Save profile': 'Save el profile',
    'Next': 'Ba3do', 'Back': 'Rja3', 'Skip': 'Fawwet', 'Send': 'B3at', 'Send ➜': 'B3at ➜', 'Copy link': 'Copy el link', 'Copied!': 'Ensakh!', 'Share': 'Share',
    'Start': 'Yalla', 'Remove': 'Sheel', 'Undo': 'Rja3 3anna', 'Open': 'Ftah', 'Open it': 'Ftaha', 'Change it': 'Ghayyra', 'Got it': 'Fhemt',
    'Yes': 'Eh', 'No': 'La2', 'Or': 'Aw', 'or scan': 'aw scan',
    'We couldn\'t find that page': 'Ma la2ayna hal saf7a',
    "We couldn't find that page": 'Ma la2ayna hal saf7a. Daye3a aktar mn mafatee7 el sayyara.',
    'Check the link, or head back home.': 'Shayyek 3al link, aw rja3 3al beit.',
    'Page not found — Fawda': 'Ma la2ayna shi — Fawda',
    'Thanks for playing.': 'Merci enno l3ebt! Ma tensa tsallem 3a teta.',
    // ---------- login ----------
    'Only hosts log in here. Hosts get an invite link from the owner.': 'Bas el hosts byfoutou mn hon. El host byeje3lo link mn sa7eb el ma7al.',
    'Username': 'Esm el user', 'Password': 'Password', 'Current password': 'El password el 2adim', 'New password': 'Password jdid',
    'Just playing? You don\'t need an account —': 'Bas badde el3ab? Ma baddak account —',
    "Just playing? You don't need an account —": 'Bas baddak tel3ab? Ma baddak account —',
    'enter the game PIN here': 'ekteb el PIN hon',
    'Fill in your username and password.': 'Ekteb el username w el password. Ma fina n7azzer.',
    'Wrong username or password.': 'El username aw el password ghalat. Jarreb esm el bisse?',
    'Too many tries. Wait 10 minutes and try again.': 'Jarrabt ktir. Rou7 e3mol 2ahwe w rja3 ba3d 10 d2aye2.',
    'Create account': 'E3mol account', 'Create my account': 'E3melle account', 'Create your host account': 'E3mol account host',
    'Set up your owner account': 'Rakkeb account sa7eb el ma7al',
    'You are the first one here, so you become the owner. You can invite other hosts later.': 'Enta awwal wa7ad hon, ya3ne enta el ma3allem. Fik tde3e hosts tenyin ba3den.',
    'You were invited to host games on Fawda.': 'Ejetak da3we la tfawwet le3eb 3a Fawda. Tfaddal!',
    'Your name': 'Esmak', 'Name players see': 'El esm li byshoufo el le3ibe',
    'Shown to players, e.g. "Chief Raed"': 'Byetla3 lal le3ibe, metl "Chief Raed"',
    'At least 6 characters': '3al a2all 6 7orouf',
    'Passwords need at least 6 characters.': 'El password baddo 3al a2all 6 7orouf. "123" mish password.',
    'Usernames use 3–24 letters, numbers, dots or underscores.': 'El username mn 3 la 24 7arf, ar2am, no2at aw _.',
    'That username is taken. Try another one.': 'Hal esm ma25oud. Jarreb ghayro.',
    'You need an invite link from the owner to create a host account.': 'Baddak link da3we mn sa7eb el ma7al la ta3mol account host.',
    'That invite link was already used or turned off. Ask the owner for a new one.': 'Hal link enesta3mal aw et-tafa. Etlob wa7ad jdid.',
    'The owner has turned off this account.': 'Sa7eb el ma7al tafa hal account.',
    'Your current password is not right.': 'El password el 2adim mish sa7.',
    'Password changed': 'Tghayyar el password', 'Profile saved': 'Ensaf el profile',
    'Change password': 'Ghayyer el password',
    // ---------- dashboard ----------
    'Welcome back': 'Ahla w sahla, wle!', 'Overview': 'Nazra 3amme', 'My quizzes': 'Quizzeti', 'Challenges': 'Ta7addiyet', 'Reports': 'Taqarir', 'Hosts': 'Hosts',
    'Create a quiz': 'E3mol quiz', 'Type or paste questions': 'Ekteb aw 7ott as2ile',
    'Host a live game': 'Fawwet le3be live', 'Pick a quiz, show the PIN': 'Na22e quiz, farje el PIN',
    'Ready-made quizzes': 'Quizzet jehze', 'Who won, what was hard': 'Min rebe7, w shou kan sa3b',
    'Party games': 'Le3eb el sahra', '10 games for groups: Mafia, Charades, Draw it and more': '10 le3eb lal shelle: Mafia, Bala 7ake, Rsoma w ba3d',
    'Quizzes': 'Quizzet', 'Questions written': 'As2ile mktoube', 'Live games hosted': 'Le3eb live', 'Players reached': 'Le3ibe wselnelon',
    'Recent quizzes': 'Akher el quizzet', 'Recent games': 'Akher el le3eb', 'All ➜': 'Kellon ➜',
    'Nothing here yet': 'Ma fi shi hon ba3d', 'Your quizzes will show up here.': 'El quizzet taba3ak byetla3o hon.',
    'No games yet': 'Ma fi le3eb ba3d', 'Host a quiz and its results land here.': 'Fawwet quiz w el nateyij btenzal hon.',
    'No challenges yet': 'Ma fi ta7addiyet ba3d',
    'Open My quizzes and press 🏁 on a quiz to send it as a challenge.': 'Ftah Quizzeti w ekbos 🏁 3a quiz la teb3ato ta7adde.',
    'Challenges let players finish a quiz on their own time. Create one from any quiz with the 🏁 button.': 'El ta7adde byekhalle el le3ibe ykhallso el quiz 3a ra7ton. E3melo mn ay quiz bel 🏁.',
    'No reports yet': 'Ma fi taqarir ba3d',
    'After you host a game or run a challenge, its results show up here.': 'Ba3d ma tfawwet le3be aw ta7adde, el nateyij byetla3o hon.',
    'Search your quizzes…': 'Fatesh bel quizzet…', 'Search your quizzes': 'Fatesh bel quizzet', '📋 Paste questions': '📋 7ott as2ile',
    'No quizzes found': 'Ma la2ayna shi', 'Try another word or category — or make the quiz yourself.': 'Jarreb kelme tenye — aw e3mol el quiz enta.',
    '▶ Host': '▶ Fawwet', '🎯 Play solo': '🎯 El3ab la 7alak', '🏁 Send as a challenge': '🏁 B3ato ta7adde', '📄 Copy': '📄 Copy', '📄 Duplicate': '📄 Nsakh', '🗑 Delete': '🗑 Em7i',
    'More actions': 'Ba3d', 'Delete this quiz?': 'Nem7i hal quiz?', 'Quiz deleted': 'Enma7a el quiz', 'Copy made': 'Ensakh',
    'Invite a host': 'D3i host', '＋ Make invite link': '＋ E3mol link da3we', 'Invite link': 'Link da3we', 'Invite links not used yet': 'Links ma enesta3malo ba3d',
    'No open invite links.': 'Ma fi links maftou7a.', 'All hosts on this site': 'Kell el hosts', 'No other hosts yet. Make an invite link above.': 'Ma fi hosts tenyin ba3d. E3mol link fo2.',
    'Turn off': 'Tfeeh', 'Turn back on': 'Rje3 shaghghelo', 'Turn off this host?': 'Ntaffe hal host?',
    'Your profile': 'El profile taba3ak', 'Avatar': 'Avatar', 'Pick an avatar': 'Na22e avatar',
    'Your character': 'Shakhsiyetak', 'Create your character': 'E3mol shakhsiyetak',
    // ---------- library ----------
    'Starter quizzes and quizzes other hosts shared. Host one live, try it solo, or copy it to edit.': 'Quizzet jehze w quizzet sharakouha hosts tenyin. Fawwet wa7ad live, jarrbo la 7alak, aw nsakho w 3addel.',
    'Search quizzes — e.g. knots, capitals, planets': 'Fatesh — metl 3o2ad, 3awasem, kawakib',
    'All': 'Kell shi', 'Starter': 'Jehez', 'Solo': 'La 7alak', 'Copy to my quizzes': 'Nsakh 3and quizzeti', 'Copied to your quizzes': 'Ensakh 3and quizzetak',
    // ---------- editor ----------
    'Untitled quiz': 'Quiz bala esm', 'Not saved yet': 'Ma ensaf ba3d', 'Unsaved changes': 'Taghyirat ma ensafo', 'All changes saved ✓': 'Kell shi ensaf ✓', 'Saving…': '3am nsayyev…',
    'Name your quiz': 'Sammi el quiz', 'Title': 'El 3enwen', 'Description': 'El wasf', 'Optional': 'Eza baddak', 'Category': 'El fe2a', 'Who can see it': 'Min fi yshoufo', 'Only me': 'Bas ana',
    'Cover icon': 'Icon el ghlef', 'Cover colour': 'Lon el ghlef', 'Start adding questions': 'Yalla zid as2ile',
    'Multiple choice': 'Khayarat', 'True or false': 'Sa7 aw ghalat', 'Type answer': 'Ekteb el jawab', 'Poll (no points)': 'Ta7wit (bala no2at)',
    'Type your question here': 'Ekteb el so2al hon', '＋ Add answer': '＋ Zid jawab', '＋ Add question': '＋ Zid so2al', '＋ Next question': '＋ So2al tene',
    'Tap ✓ to mark the right answer. You can mark more than one.': 'Da22 ✓ 3al jawab el sa7. Fik t2asher aktar mn wa7ad.',
    '⏱ Time limit': '⏱ El wa2t', '⭐ Points': '⭐ No2at', '🖼 Picture link': '🖼 Link soura', 'Standard': '3adi', 'Double points': 'No2at dabel', 'No points': 'Bala no2at',
    'Optional — paste an image address starting with https://': 'Eza baddak — 7ott link soura byebda b https://',
    '↑ Move up': '↑ Tla3 la fo2', '↓ Move down': '↓ Nzal la ta7t', '🗑 Delete question': '🗑 Em7i el so2al', 'Next question': 'So2al tene', 'Delete this question?': 'Nem7i hal so2al?',
    'Question duplicated': 'Ensakh el so2al', 'Paste': '7ott', 'Try': 'Jarreb', 'Quiz settings': 'Settings el quiz', 'True': 'Sa7', 'False': 'Ghalat',
    'Fix the problems listed above first.': 'Zabbet el mashekel li fo2 2abel.', 'Before you can host this quiz:': '2abel ma tfawwet hal quiz:',
    '📋 Paste your questions': '📋 7ott as2iltak', 'Paste here…': '7ott hon…', 'Accepted answers': 'Ajwibe ma2boule', '＋ Another way to write it': '＋ Tari2a tenye la tektebha',
    'You can only edit your own quizzes.': 'Fik t3addel bas quizzetak.',
    // ---------- reports ----------
    '← All reports': '← Kell el taqarir', 'Full report': 'El taqrir kemel', '⬇ Download spreadsheet': '⬇ Nazzel el jadwal', 'Delete this report?': 'Nem7i hal taqrir?',
    'Tap a player to see each of their answers.': 'Da22 3a la3ib la tshouf ajwibto.', 'Player': 'La3ib', 'Players': 'Le3ibe', 'Score': 'No2at', 'Correct': 'Sa7!',
    '🧐 Highlighted questions were the hardest — worth going over again with your group.': '🧐 El as2ile el m3allame kenet el as3ab — ra7 ta3iddon ma3 el shelle.',
    // ---------- quiz game: host + phone ----------
    'Hosting — Fawda': 'Host — Fawda', 'Play — Fawda': 'El3ab — Fawda', '1. Go to': '1. Rou7 3a', '2. Enter Game PIN': '2. Ekteb el PIN', '2. Enter PIN': '2. Ekteb el PIN',
    'Copy join link': 'Copy link el dkhoul', 'Open to join': 'Maftou7 lal dkhoul', 'Locked': 'M2affal', 'Start game': 'Yalla nballesh', 'End game': 'Khalls el le3be', 'End the game now?': 'Nkhalls el le3be hala2?',
    'Questions on players\' phones': 'El as2ile 3a telephonet el le3ibe', "Questions on players' phones": 'El as2ile 3a telephonet el le3ibe',
    'Waiting for players… Tap a name to remove that player.': 'Nenetor el le3ibe… Da22 3a esm la ttalle3o.',
    'Waiting for players to join…': 'Nenetor el le3ibe… akid 3al tari2, 3al2in bel 3aj2a.',
    'Your nickname': 'Esm el dal3', 'Nickname': 'Esm el dal3', 'Type a nickname first.': 'Ekteb esm awwal. "Habibi" mish 7elwe la kell el shelle.',
    'Someone already took that nickname. Pick another.': 'Fi 7ada sabak 3a hal esm. Na22e ghayro.',
    'Look for your name on the big screen.': 'Fatesh 3a esmak 3al shashe el kbire.',
    'Next question coming up…': 'El so2al el jeye 3al tari2…', 'Time!': 'Khelso el wa2t!', "Time's up": 'Khelso el wa2t',
    'Answer locked in': 'El jawab ensaf, ma fi rja3a', 'Fingers crossed… watch the big screen.': 'Sallo 3al nabe… tallaa3 3al shashe.',
    'Not quite': 'Ma zabtet', 'Not this time': 'Mish hal marra', 'You got it!': 'Jebta!', 'No answer': 'Ma jawabt', 'Scoreboard': 'El tartib', 'Leaderboard': 'El tartib',
    'Final results': 'El nateyij el niha2iye', 'Final leaderboard': 'El tartib el niha2i', 'Final standings': 'El tartib el akhir', 'Final ranking': 'El tartib el akhir', 'Full ranking': 'El tartib kemel',
    'And the winner is': 'W el rebe7 huwwe', 'Winner': 'El rebe7', 'You won!': 'Rbe7t! Ballesh el zaffe!', 'You win!': 'Rbe7t!', 'You lose': 'Khsert, ma tez3al',
    'The game has ended': 'Khelset el le3be', 'Join another game': 'Fout 3a le3be tenye', 'Play again': 'Mn jdid!', 'Next question ➜': 'So2al tene ➜',
    'Type your answer': 'Ekteb jawabak', 'Send answer': 'B3at el jawab', 'Pick the right answer': 'Na22e el jawab el sa7', 'True or false?': 'Sa7 aw ghalat?',
    'Poll: no wrong answers': 'Ta7wit: ma fi ghalat', 'Polls collect opinions — there is no right answer.': 'El ta7wit la2 ra2yak — ma fi jawab sa7.',
    'Correct answer': 'El jawab el sa7', 'Correct answers': 'El ajwibe el sa7', 'The answer is': 'El jawab', 'The answer was': 'El jawab kan',
    'Show the QR code bigger': 'Kabber el QR', 'Show bigger': 'Kabber', 'QR code to join': 'QR code la tfout', 'QR code to join the game': 'QR code la tfout 3al le3be',
    'Stop timer': 'Wa22ef el wa2t', 'Skip to results': 'Fawwet 3al nateyij', 'See final results': 'Shouf el nateyij el akhire', 'Replay the reveal': 'Aid el 3ard',
    'You were removed from the game': 'Tala3ouk mn el le3be', 'Ask the host if you want to join again.': 'Es2al el host eza baddak terja3.',
    'The game has already started.': 'El le3be ballashet. Ta2akhart metl 3adtak.', 'This game is full.': 'El le3be malyene.', 'The host has locked this game.': 'El host sakkar el le3be.',
    'You already answered.': 'Jawabt ya habibi.', 'Too late — time is up.': 'Ta2akhart — khelso el wa2t.', 'Time is up.': 'Khelso el wa2t.',
    'Game not found.': 'Ma la2ayna el le3be.', 'You are not in this game.': 'Enta mish bi hal le3be.',
    // ---------- challenge ----------
    'Challenge — Fawda': 'Ta7adde — Fawda', 'Challenge code': 'Code el ta7adde', 'No challenge with that code.': 'Ma fi ta7adde b hal code.', 'This challenge has closed': 'Hal ta7adde sakkar', 'This challenge has closed.': 'Hal ta7adde sakkar.',
    'See my result 🏁': 'Farjine natijte 🏁', 'Your challenge is ready 🎉': 'El ta7adde jehez 🎉', 'Enter another code': 'Ekteb code tene',
    // ---------- party: host screen ----------
    'Party games — Fawda': 'Le3eb el sahra — Fawda', 'Party game — Fawda': 'Le3bet sahra — Fawda',
    'Ten games for a group in one room. The big screen runs the game, and everyone plays on their own phone. You can switch games any time from the lobby.': '3ashr le3eb lal shelle bi ghorfe wa7de. El shashe el kbire btemsik el le3be, w kel wa7ad byel3ab 3a telephono. Fik tghayyer el le3be ay wa2t mn el lobby.',
    'Secret roles': 'Adwar sirriye', 'Get to know each other': 'T3arrafo 3a ba3d', 'Quick thinking': 'Tafkir sari3', 'Act it out': 'Massel',
    'Back to dashboard': 'Rja3 3al lawe7a', 'Picked': 'Na22aytha', 'Close room': 'Sakker el ghorfe', 'Close this room?': 'Nsakker el ghorfe?', 'Players will be sent home.': 'El le3ibe byrja3o 3al beit. Teta 3am tenetorhon.',
    'Open a new room': 'Ftah ghorfe jdide', 'Log in to open a party room': 'Fout la tefta7 ghorfe', 'Please log in to open a party room.': 'Fout la tefta7 ghorfe.',
    'Words': 'Kelmet', 'Mixed': 'Mkhalbata', 'Rounds': 'Jawlet', 'Talk time': 'Wa2t el 7ake', 'Show roles when players are out': 'Farje el adwar lamma 7ada yetla3',
    'Round': 'Jawle', 'Next round': 'Jawle tenye', 'Back to the lobby': 'Rja3 3al lobby', 'Play another game': 'El3abo le3be tenye', 'Reset scores': 'Saffer el no2at',
    'Tap anywhere to close': 'Da22 wein ma kan la tsakker', 'Tap to close': 'Da22 la tsakker',
    'Count the votes now': 'Ed el aswet hala2', 'Show the votes now': 'Farje el aswet hala2', 'Show the answer now': 'Farje el jawab hala2', 'Show the lie now': 'Farje el kezbe hala2',
    'Show the winners': 'Farje min rebe7', 'Show the word': 'Farje el kelme', 'Show the task': 'Farje el mhimme', 'See the scores': 'Shouf el no2at',
    'Wait for at least one player to join.': 'Natter 3al a2all la3ib wa7ad. Ma fik tel3ab ma3 7alak (ma tkoun 7azin).',
    'This room has closed.': 'Hal ghorfe sakkaret.', 'This room is full (16 players).': 'El ghorfe malyene (16 la3ib). Ahla mn 3ers bi Jounieh.',
    'The host has locked this room.': 'El host sakkar el ghorfe.', 'You are not in this room.': 'Enta mish bi hal ghorfe.', 'Not the host.': 'Enta mish el host.',
    'A round is being played. Ask the host to go back to the lobby, then join.': 'Fi jawle 3am tel3ab. Es2al el host yerja3 3al lobby, ba3den fout.',
    'Go back to the lobby first.': 'Rja3 3al lobby awwal.', 'Already playing.': '3am nel3ab ba3d.',
    // ---------- party: phone ----------
    'Join a party game': 'Fout 3a le3bet el sahra', 'Join another room': 'Fout 3a ghorfe tenye', 'Room closed': 'El ghorfe sakkaret', 'The room has closed': 'El ghorfe sakkaret',
    'You were removed from the room': 'Tala3ouk mn el ghorfe', 'Please join again.': 'Fout mn jdid.', 'Type your name first.': 'Ekteb esmak awwal.',
    'Shuffle': 'Kharbet', 'Outfit': 'Tiyeb', 'Outfit colour': 'Lon el tiyeb', 'Hat': 'Ta2iye', 'Hair': 'Sha3r', 'Hair colour': 'Lon el sha3r', 'Skin': 'Bashra', 'Eyes': '3youn', 'Mouth': 'Tem', 'Extras': 'Ziyedet', 'Colour': 'Lon',
    'Scout uniform': 'Badle kashfiye', 'T-shirt': 'T-shirt', 'Hoodie': 'Hoodie', 'Sports jersey': 'Kanze riyadiye', 'Suit and tie': 'Badle w karafe', 'Jacket': 'Jacket', 'Sweater': 'Kanze',
    'Look at the big screen': 'Tallaa3 3al shashe el kbire', 'Look at the big screen.': 'Tallaa3 3al shashe el kbire.', 'Watch the big screen': 'Tallaa3 3al shashe', 'Watch the big screen.': 'Tallaa3 3al shashe.',
    'Look at your phone in secret': 'Tallaa3 3a telephonak bel sirr', 'Check your phone and keep it secret': 'Shouf telephonak w khallik sakit',
    'Make sure nobody can see your screen.': 'Ta2akkad ma 7ada 3am ybasbes 3a shashtak. Khsousan khaltak.',
    'Tap to see your secret': 'Da22 la tshouf el sirr', 'Tap the card to hide it.': 'Da22 3al kart la tkhabbih.',
    'Ready. Waiting for the others…': 'Jehez. Nenetor el ba2iyin… dayman fi wa7ad 3am yesh7an.', 'Waiting for the others…': 'Nenetor el ba2iyin…',
    'Saved. You can change it until everyone has picked.': 'Ensaf. Fik tghayyer ra2yak la ykhallso kellon.', 'Saved. You can change it.': 'Ensaf. Fik tghayyer.',
    'Vote saved. You can change it until everyone has voted.': 'Ensaf sotak. Fik tghayyer la ysawwto kellon.', 'Saved. You can change it until the night ends.': 'Ensaf. Fik tghayyer la tkhallas el lele.',
    'Tap one.': 'Na22e wa7ad.', 'Tap a player.': 'Na22e la3ib.', 'Tap a player, or skip.': 'Na22e la3ib, aw fawwet.', 'Tap a player. You can pick yourself.': 'Na22e la3ib. Fik tna22e 7alak.',
    'Vote now': 'Sawwet hala2', 'Vote on your phone': 'Sawwet 3a telephonak', 'Who do you suspect?': 'Min 3am tshekk fi?', 'Skip vote': 'Ma badde sawwet',
    'Pick one.': 'Na22e wa7ad.', 'Pick a player.': 'Na22e la3ib.', 'Pick an answer.': 'Na22e jawab.', 'Player not found.': 'Ma la2ayna el la3ib.',
    'The votes': 'El aswet', 'The votes are in': 'Wselo el aswet', 'The results are in': 'Wselo el nateyij', 'Results': 'El nateyij',
    'Nobody voted.': 'Ma 7ada sawwat. Kellon 3am yakelo?', 'No one had the most votes.': 'Ma 7ada akhad aktar aswet.', 'A tie. Nobody has the most votes.': 'Ta3edol. Ma 7ada rebe7, metl kell nhar a7ad.',
    "You're with the majority": 'Enta ma3 el aktariye', "You're in the minority": 'Enta ma3 el a2alliye… metl dayman', 'A perfect split': 'Enkasamo nossayn bel zabet',
    'A perfect split! No points this time.': 'Enkasamo nossayn! Ma fi no2at hal marra.', '+1 for everyone in the majority': '+1 la kell li ma3 el aktariye',
    'The group picked you!': 'El shelle na22atak enta! Ma tez3al.', 'The group says': 'El shelle bt2oul', 'The group decides. No take-backs.': 'El shelle bt2arrer. Ma fi rja3a.',
    'Points': 'No2at', 'You came': 'Jit', 'Up': 'Tle3t',
    'Write a fake answer that sounds real. If others pick it, you score.': 'Ekteb jawab mkhattat byemsho 3layh. Eza 7ada na22a, btesjal.',
    'Your fake answer': 'Kezebtak', 'Send my fake answer': 'B3at kezebte', 'Type a fake answer.': 'Ekteb jawab kezb.',
    'That is the real answer! Type a fake one to fool the others.': 'Hayda el jawab el sa7! Ekteb wa7ad kezb ya zaki.',
    'Which one is real? Your own answer is not here.': 'Ayya wa7ad el sa7? Jawabak mish hon.', 'That is your own answer. Pick another.': 'Hayda jawabak enta. Na22e ghayro.',
    'The real answer': 'El jawab el sa7', 'The real answer is…': 'El jawab el sa7 huwwe…', 'Fooled!': 'Akalta!', 'Nobody was fooled': 'Ma 7ada akala', 'Who fooled the most?': 'Min kazzab aktar?',
    'These are yours': 'Hawdo ilak', 'These are yours. Wait for the others.': 'Hawdo ilak. Natter el ba2iyin.',
    'Nobody knows. Guess closest.': 'Ma 7ada bya3ref. 7azzer el a2rab.', 'Lock in my guess': 'Sabbet ta7zire', 'Your guess': 'Ta7zirtak', 'Type a number.': 'Ekteb ra2m.', 'Type a guess.': 'Ekteb ta7zire.',
    'Read your task in secret': 'E2ra mhimmtak bel sirr', 'Your task': 'Mhimmtak', "You're the faker": 'Enta 3amel 7alak!', "You\\'re the faker": 'Enta 3amel 7alak!',
    'Everyone else got a task. When the countdown says go, watch them and copy what they do. Don\'t get caught!': 'Kellon akhado mhimme illa enta. Lamma ye2ol yalla, tallaa3 3layhon w 3mol metlon. Ma tenkasheff!',
    "Everyone else got a task. When the countdown says go, watch them and copy what they do. Don't get caught!": 'Kellon akhado mhimme illa enta. Lamma ye2ol yalla, tallaa3 3layhon w 3mol metlon. Ma tenkasheff!',
    'Who was faking?': 'Min kan 3amel 7alo?', 'You were caught!': 'Kamashouk!', 'Got away with it!': 'Zamatet ma3ak!', 'Caught!': 'Kamashneh!',
    'Count down 3, 2, 1': 'Ed 3, 2, 1', 'Count down again': 'Ed mn jdid', 'Go!': 'Yallaaa!',
    "You're the odd one out": 'Enta el gharib!', "You don't know the word. Listen, blend in, and work out what it is.": 'Ma bta3ref el kelme. Esma3, 3mol 7alak fehim, w 7awel tla2iha.',
    'Who is the odd one out?': 'Min el gharib?', 'One guess: what was the word?': 'Ta7zire wa7de: shou kenet el kelme?',
    'One guess: what was the word? Get it right and you still win the round.': 'Ta7zire wa7de: shou kenet el kelme? Eza zabtet, btorba7 el jawle.',
    'Listen, but no hints!': 'Esma3, bas bala talmi7at!', 'Skip the guess': 'Fawwet el ta7zire',
    'Write two truths and a lie': 'Ekteb tnen sa7 w kezbe', 'Write all three.': 'Ekteb el tlete.', 'Choose which one is the lie.': 'Na22e ayya wa7de el kezbe.',
    'Write three things about yourself. Two true, one made up. Then pick which one is the lie.': 'Ekteb 3 ashya 3annak. Tnen sa7, w wa7de mkhattata. Ba3den na22e el kezbe.',
    'This one is the lie': 'Hayde el kezbe', 'You spotted the lie!': 'Kashaft el kezbe!', 'Lie:': 'Kezbe:', 'True:': 'Sa7:',
    'Act this out, no talking': 'Massel hayda, bala 7ake', 'Keep a straight face while they guess!': 'Khallik jedde w hene 3am y7azzro!',
    'When someone gets it, tap who:': 'Lamma 7ada yjiba, da22 3layh:', 'Skip this word': 'Fawwet hal kelme', 'Watch the actor and shout your guess!': 'Tallaa3 3al momassel w 3ayyet ta7zirtak!',
    'Nobody guessed it': 'Ma 7ada jeba', 'Nobody guessed.': 'Ma 7ada jeba.', 'Next actor': 'El momassel el jeye', 'End this turn': 'Khalls hal door',
    'Draw this, no letters or numbers': 'Rsom hayda, bala 7orouf aw ar2am', 'Drawing board': 'Lawe7 el rasm', 'Eraser': 'Mem7aye', 'Clear': 'Em7i kello',
    'Type your guess on your phone': 'Ekteb ta7zirtak 3a telephonak', 'You are drawing!': 'Enta 3am terssom! Picasso, eh?', 'Wait for the next drawing.': 'Natter el rasme el jeye.',
    'You already got it.': 'Jebta ya ba6al.', 'Next drawer': 'El rassem el jeye', 'Best artists': 'A7san fannenin', 'The drawing': 'El rasme',
    'Start guessing': 'Ballesh 7azzer',
    // ---------- mafia ----------
    'My role': 'Doore', 'Your role': 'Doorak', "I\\'m ready": 'Jehez', "I'm ready": 'Jehez', 'Villager': 'Ibn el day3a', 'Detective': 'Mo7a22e2', 'Doctor': 'Doctor',
    'The town sleeps. Everyone, quietly make your choice on your phone. No talking!': 'El day3a nayme. Kellon, na22o bel sirr 3a telephonetkon. Hess!',
    'Who will you take tonight?': 'Min ra7 tekhdo el lele?', 'Who will you protect?': 'Min ra7 te7me?', 'Who will you check?': 'Min ra7 tfatesh?',
    'Morning comes': 'Tole3 el daw', 'Morning': 'Sob7', 'A quiet night. Nobody was taken.': 'Lele hedye. Ma 7ada ra7. 7ata el moteur ma ta2.',
    'The Mafia struck, but the doctor saved them!': 'El Mafia darabet, bas el doctor khallaso!', 'You were taken in the night': 'Akhadouk bel lele',
    'Talk it over. Who is Mafia?': 'Tkhenna2o. Min el Mafia?', 'Who should leave the town?': 'Min lezem yfell mn el day3a?', 'Nobody is out today': 'Ma 7ada tele3 el yom',
    'They were Mafia!': 'Kan Mafia!', 'You were voted out': 'Tala3ouk bel aswet', 'You are out': 'Tle3t', 'You are out. Stay quiet and keep your role secret.': 'Tle3t. Khallik sakit w ma tfadda7 doorak.',
    'Stay quiet and enjoy the show.': 'Khallik sakit w etfarraj 3al masra7.', 'The Mafia win!': 'Rebe7et el Mafia!', 'The village wins!': 'Rebe7et el day3a!',
    'The village found every Mafia member.': 'El day3a kashafet kell el Mafia.', 'The Mafia took the town.': 'El Mafia akhadet el day3a.', 'Every Mafia member was found.': 'Kashafna kell el Mafia.',
    'Start the night': 'Ballesh el lele', 'Start the day': 'Ballesh el nhar', 'End the night now': 'Khalls el lele hala2', 'Only players still in can vote.': 'Bas li ba3don jowwa byesawwto.',
    'not Mafia': 'mish Mafia', 'a Villager': 'Ibn day3a',
    // ---------- generic phrases on many screens ----------
    'Time': 'El wa2t', 'Game': 'Le3be', 'Code': 'Code', 'Link': 'Link', 'Results appear here as players finish.': 'El nateyij btetla3 hon lamma ykhallso el le3ibe.',
    'No one has played yet': 'Ma 7ada le3eb ba3d', 'No one has played yet. Be the first!': 'Ma 7ada le3eb ba3d. Kun enta el awwal!', 'Nobody yet': 'Ma 7ada ba3d',
    'Tap anywhere to close': 'Da22 wein ma kan la tsakker'
  };

  /* game names, taglines, how-to text and wordmarks */
  const G = {
    odd: ['Min el gharib?', 'Kellon ba3rfo el kelme. Ella wa7ad.', 'Kellon byekhdo nafs el kelme el sirriye, ella wa7ad ma bya3refa. Es2alo ba3ed 3anna bala ma t2oulouha, w ba3den sawwto: min el gharib?', 'Min el <span class="wm-out">gharib?</span>'],
    faker: ['3amel 7alo', '3mol metlon. Ma tenkasheff.', 'Kellon byekhdo nafs el mhimme, metl "shawer 3a a7la wa7ad", ella wa7ad 3amel 7alo fehim. Kellon by3emlouha sawa, ba3den sawwto: min kan 3amel 7alo?', '<span class="wm-ghost" aria-hidden="true">3amel 7alo</span>3amel 7alo'],
    mafia: ['Mafia', 'El day3a nayme. Fi 7ada fey2an.', 'Mafia mkhabbayin bel day3a, ma3on mo7a22e2 w doctor. Bel lele el Mafia byekhdo 7ada. Bel nhar kellon byetkhena2o w ytal3o 7ada bel aswet. El shashe hiyye el ra7i.', 'Mafia'],
    likely: ['Min aktar wa7ad', 'El shelle bt2arrer. Ma fi rja3a.', 'Min aktar wa7ad bya3mel voice note 7 d2aye2? Kellon byesawwto 3a telephonon. Sawwet ma3 el aktariye w khod no2ta.', 'Min aktar wa7ad<span class="wm-dots">…</span>'],
    wyr: ['Shou btfadel?', 'Babayn. Na22e wa7ad.', 'Khayaryn, da22a wa7de. Shouf kif btenkesem el shelle, w khod no2ta eza kenet ma3 el aktariye.', '<span class="wm-a">Shou</span> <span class="wm-b">btfadel?</span>'],
    truths: ['Tnen sa7 w kezbe', 'Tnen 7a2i2iyin. Ekshof el kezbe.', 'Kel wa7ad byekteb 3 ashya 3anno: tnen sa7 w kezbe. El shelle bt7azzer el kezbe. Eza kazzabt mnih, btesjal.', 'Tnen sa7 <span class="wm-lie">w kezbe</span>'],
    bluff: ['Kezbe bayda', 'Khattet. Bas khalliha tenbale3.', 'Ma3lume gharibe bas sa7, fiya fara8. Kel wa7ad byekteb jawab kezb la yghashsh el ba2iyin, ba3den kellon by7awlo yla2o el sa7.', null, ['Kezbe', 'bayda']],
    number: ['2rib 3al ra2m', 'Ma 7ada bya3ref. 7azzer el a2rab.', 'So2al jawabo ra2m. Kel wa7ad byekteb ta7zire, w el tlete el a2rab byesjalo.', '2rib 3al <span class="wm-num">ra2m</span>'],
    charades: ['Bala 7ake', 'Ma fi kelme. Kella drama.', 'La3ib wa7ad bymassel el kelme li 3a telephono bala 7ake. Kellon by3ayto ta7zirat, w el momassel byda22 3a min jeba.', 'Bala 7ake'],
    draw: ['Rsoma!', 'Enta btersom. Hene by7azzro. Bsor3a.', 'La3ib wa7ad byersom 3a telephono w el rasme btetla3 live 3al shashe. El ba2iyin byektbo ta7zirat. Kell ma kont asra3, btekhod aktar.', 'Rsoma!']
  };
  const GROUPS = { 'Secret roles': 'Adwar sirriye', 'Get to know each other': 'T3arrafo 3a ba3d', 'Quick thinking': 'Tafkir sari3', 'Act it out': 'Massel' };

  /* phrases with numbers or names inside: [pattern, replacement] */
  const P = [
    [/^(\d+) players? so far\. The host starts the game\.$/, '$1 la3ib la hala2. El host byballesh el le3be.'],
    [/^(\d+) players?$/, '$1 le3ibe'], [/^(\d+) player$/, 'la3ib wa7ad'],
    [/^Round (\d+) of (\d+)(.*)$/, 'Jawle $1 mn $2$3'], [/^Round (\d+)(.*)$/, 'Jawle $1$2'],
    [/^Question (\d+) of (\d+)(.*)$/, 'So2al $1 mn $2$3'], [/^(\d+) of (\d+)$/, '$1 mn $2'],
    [/^(\d+) of (\d+) answered$/, '$1 mn $2 jawabo'], [/^of (\d+) answered$/, 'mn $1 jawabo'],
    [/^(\d+) of (\d+) got it right$/, '$1 mn $2 zabtet ma3on'], [/^(\d+) of (\d+) done$/, '$1 mn $2 khallaso'],
    [/^(\d+) points?$/, '$1 no2at'], [/^\+(\d+) points? for you$/, '+$1 ilak'], [/^1 point$/, 'no2ta wa7de'],
    [/^(\d+) pts$/, '$1 no2at'], [/^(\d+) rounds$/, '$1 jawlet'], [/^(\d+) min$/, '$1 d2i2a'], [/^(\d+) Qs$/, '$1 so2al'],
    [/^(\d+)\+ players$/, '$1+ le3ibe'], [/^(\d+) to (\d+) players$/, 'mn $1 la $2 le3ibe'],
    [/^(\d+) players · (.*)$/, '$1 le3ibe · $2'], [/^(\d+) players? · 3 to 16 players$/, '$1 le3ibe · mn 3 la 16'],
    [/^Need (\d+) more$/, 'Baddna $1 kamen'], [/^Open a room for (.+)$/, 'Ftah ghorfe la $1'],
    [/^Pick one on your phone\. (\d+) of (\d+) have picked\.$/, 'Na22e 3a telephonak. $1 mn $2 na22o.'],
    [/^Vote on your phone\. (\d+) of (\d+) have voted\.$/, 'Sawwet 3a telephonak. $1 mn $2 sawwato.'],
    [/^Vote on your phone\. (\d+) have voted\.$/, 'Sawwet 3a telephonak. $1 sawwato.'],
    [/^Which one is real\? Pick it on your phone\. (\d+) of (\d+) have picked\.$/, 'Ayya wa7ad el sa7? Na22e 3a telephonak. $1 mn $2 na22o.'],
    [/^Who should leave the town\? You can also skip\. (\d+) of (\d+) have voted\.$/, 'Min lezem yfell? Fik tfawwet. $1 mn $2 sawwato.'],
    [/^You're (\d+)(st|nd|rd|th)$/, 'Enta el $1'], [/^(\d+)(st|nd|rd|th)$/, '$1'],
    [/^You're (\d+)(st|nd|rd|th) · (.*)$/, 'Enta el $1 · $3'],
    [/^You're in, (.+)$/, 'Fetet, $1! Ahla w sahla'], [/^Join PIN (\d+)$/, 'Fout 3al PIN $1'],
    [/^(.+) leads with (\d+) points$/, '$1 mtsadder b $2 no2ta'], [/^(.+) is acting$/, '$1 3am ymassel'], [/^(.+) is drawing$/, '$1 3am yersom'],
    [/^What is (.+) drawing\?$/, 'Shou 3am yersom $1?'], [/^(.+) asks first$/, '$1 byes2al awwal'], [/^(.+) is out$/, '$1 tele3'],
    [/^(.+) was taken in the night$/, '$1 ra7 bel lele'], [/^(.+)'s lie was…$/, 'Kezbet $1 kenet…'], [/^Which one is (.+)'s lie\?$/, 'Ayya wa7de kezbet $1?'],
    [/^(.+), what was the word\?$/, '$1, shou kenet el kelme?'], [/^(.+) guessed$/, '$1 jeba'], [/^(.+) is correct$/, '$1 sa7'], [/^(.+) chose to skip$/, '$1 fawwat'],
    [/^Time! (\d+) words? guessed$/, 'Khelso el wa2t! $1 kelmet jebouhon'], [/^(\d+) guessed so far$/, '$1 jebouha la hala2'],
    [/^(\d+) seconds left$/, 'Ba2i $1 tenye'], [/^Day (\d+): who is Mafia\?$/, 'Nhar $1: min el Mafia?'],
    [/^(\d+)% correct$/, '$1% sa7'], [/^🔥 Streak (\d+) · \+(\d+) bonus$/, '🔥 $1 wara ba3d · +$2 bonus'],
    [/^Logged in as @(.+)$/, 'Fetet ka @$1'], [/^…and (\d+) more$/, '…w $1 kamen'],
    [/^(\d+) min ago$/, 'mn $1 d2i2a'], [/^(\d+) h ago$/, 'mn $1 se3a'], [/^(\d+) days ago$/, 'mn $1 iyyem']
  ];

  Object.assign(T, {
    '+1 minute': '+1 d2i2a (la2ann fi wa7ad 3am y7allel)', '1 day': 'yom', '1 week': 'jem3a', '2 weeks': 'jem3tein', '3 days': '3 iyyem',
    'A challenge code with letters works here too.': 'Code el ta7adde (bel 7orouf) byemshe hon kamen.',
    'A question with a number for an answer. Everyone types a guess, and the three closest score.': 'So2al jawabo ra2m. Kel wa7ad byekteb ta7zire, w el tlete el a2rab byesjalo.',
    'A strange but true fact with a blank. Everyone writes a fake answer to fool the others, then tries to pick the real one.': 'Ma3lume gharibe bas sa7, fiya fara8. Kel wa7ad byekteb jawab kezb la yghashsh el ba2iyin, ba3den kellon by7awlo yla2o el sa7.',
    'Accepted:': 'Ma2boul:', 'Add questions': 'Zid as2ile', 'Agree with your fellow Mafia. The most-picked player is taken.': 'Ettefe2 ma3 jama3tak. Li byenna22a aktar, byrou7.',
    'All set': 'Kell shi jehez', 'Another accepted answer': 'Jawab tene ma2boul',
    'Ask anyone a question, then they ask someone else.': 'Es2al ay wa7ad so2al, w huwwe bis2al ghayro.',
    'Back to reports': 'Rja3 3al taqarir', 'Buzz cut': 'Sha3r 3al zero', 'Caught! But they still have one chance…': 'Kamashneh! Bas ba3do 3ando fersa wa7de…',
    'Change them': 'Ghayyerhon', 'Charades champions': 'Abtal Bala 7ake', 'Chief Raed': 'Chief Raed', 'Closest number': '2rib 3al ra2m',
    'Could not copy — select the text and copy it yourself.': 'Ma 2derna nensakh — na22e el kitebe w nsakha enta.', 'Create link': 'E3mol link',
    'Dashboard — Fawda': 'Lawe7a — Fawda', "Do what they do. Don't get caught.": '3mol metlon. Ma tenkasheff.', 'Draw it': 'Rsoma!',
    'Each night, check one player. Only you will learn if they are Mafia. Use it wisely by day.': 'Kel lele, fatesh la3ib wa7ad. Bas enta btaaref eza Mafia. Esta3mela b 3a2l bel nhar.',
    "Each night, choose someone to take with your fellow Mafia. By day, blend in and don't get caught.": 'Kel lele, na22e 7ada tekhdo ma3 jama3tak. Bel nhar, 3mol 7alak bri2 w ma tenkasheff.',
    'Each of you has a role. Keep it to yourself. Tap "I\'m ready" when you\'ve seen it.': 'Kel wa7ad 3ando door. Khallih bel sirr. Da22 "Jehez" lamma tshoufo.',
    'Everyone goes straight to the final results.': 'Kellon byrou7o 3al nateyij el akhire.',
    'Everyone has the same task, except the faker, who has to blend in. When everyone has read it, count down and all do it at the same moment. Then talk: who was faking?': 'Kellon 3andon nafs el mhimme, ella wa7ad 3amel 7alo. Lamma kellon ye2rawa, 3eddo w 3emlouha sawa. Ba3den tkhenna2o: min kan 3amel 7alo?',
    "Everyone has the same word, except one player who doesn't know it. Ask each other questions about the word without saying it.": 'Kellon 3andon nafs el kelme, ella wa7ad ma bya3refa. Es2alo ba3ed 3anna bala ma t2oulouha.',
    'Everyone is sent home.': 'Kellon byrja3o 3al beit.', 'Everyone knows the word. Except one.': 'Kellon ba3rfo el kelme. Ella wa7ad.',
    'Everyone taps at night so nobody can tell who has a power. Your pick does nothing.': 'Kellon byda22o bel lele la ma 7ada ya3ref min 3ando 2owwe. Na22e3tak ma bta3mel shi.',
    "Everyone writes two true things and one lie about themselves. Then the group guesses each player's lie. Fool them to score.": 'Kel wa7ad byekteb tnen sa7 w kezbe 3anno. El shelle bt7azzer el kezbe. Eza kazzabt mnih, btesjal.',
    'Fake answer': 'Kezbe bayda', 'Fawda, home': 'Fawda, el beit', 'Game PIN': 'PIN el le3be', 'Game closed': 'El le3be sakkaret', 'Go to my quizzes': 'Rou7 3a quizzeti',
    'Host a quiz': 'Fawwet quiz', 'If the Mafia pick them tonight, they survive. You can pick yourself.': 'Eza el Mafia na22oh el lele, byeslam. Fik tna22e 7alak.',
    'It was': 'Kenet', 'Keep it open for': 'Khallih maftou7', 'Let them guess the word': 'Khallih y7azzer el kelme', 'Live game': 'Le3be live', 'Log in — Fawda': 'Fout — Fawda',
    'Make it up. Make it believable.': 'Khattet. Bas khalliha tenbale3.', 'Mark as correct': '2asher sa7', 'Most likely to': 'Min aktar wa7ad', 'Next player': 'El la3ib el jeye',
    'No answers': 'Ma fi ajwibe', 'No challenge code given.': 'Ma fi code ta7adde.', 'No description yet.': 'Ma fi wasf ba3d.', 'No end date': 'Bala ta2rikh niheye', 'No words yet': 'Ma fi kelmet ba3d',
    'No words. All drama.': 'Ma fi kelme. Kella drama.', 'Odd one out': 'Min el gharib?',
    'One player acts out the word on their phone, without talking. Everyone shouts guesses, and the actor taps who got it.': 'La3ib wa7ad bymassel el kelme li 3a telephono bala 7ake. Kellon by3ayto ta7zirat, w el momassel byda22 3a min jeba.',
    "One player doesn't know the task and is faking it. Do it when the big screen says go.": 'Fi wa7ad ma bya3ref el mhimme w 3amel 7alo. 3emlouha lamma el shashe t2oul yalla.',
    "One player doesn't know this word. Find them, but don't make it too easy.": 'Fi wa7ad ma bya3ref hal kelme. La2ih, bas ma tsahhela 3layh.',
    'One player draws on their phone and the drawing appears live on the big screen. Everyone else types guesses. Faster guesses score more.': 'La3ib wa7ad byersom 3a telephono w el rasme btetla3 live 3al shashe. El ba2iyin byektbo ta7zirat. Kell ma kont asra3, btekhod aktar.',
    'Only you will learn whether they are Mafia.': 'Bas enta btaaref eza Mafia.', 'Play it yourself': 'El3abo enta',
    "Players open a link and play on their own time. You see everyone's results in Reports.": 'El le3ibe byefta7o link w byel3abo 3a ra7ton. Btshouf el nateyij bel Taqarir.',
    'Question type': 'Naw3 el so2al', 'Quiz editor — Fawda': 'Ta3dil el quiz — Fawda', 'Quiz library — Fawda': 'Maktabet el quizzet — Fawda', 'Report — Fawda': 'Taqrir — Fawda',
    'Scout hat': 'Ta2iyet kashshef', 'Scout sash': 'Wesha7 kashfi', 'Search quizzes': 'Fatesh bel quizzet',
    'Secret Mafia hide among the village, with a detective and a doctor. At night the Mafia choose someone to take. By day everyone talks and votes someone out. The big screen is the narrator.': 'Mafia mkhabbayin bel day3a, ma3on mo7a22e2 w doctor. Bel lele el Mafia byekhdo 7ada. Bel nhar kellon byetkhena2o w ytal3o 7ada bel aswet. El shashe hiyye el ra7i.',
    'Send as a challenge': 'B3ato ta7adde', 'Share this link in your group chat. Players can also type the code on the Join page.': '7ott hal link bel group. El le3ibe fiyon yektbo el code 3a saf7et el dkhoul kamen.',
    'Side part': 'Far2 3al jamb', 'So your result shows on the leaderboard': 'La tetla3 natijtak bel tartib', 'Solo practice': 'Tamrin la 7alak',
    'Start a game from your dashboard to host it.': 'Ballesh le3be mn el lawe7a la tfawwetha.',
    'Talk it over. Accuse, defend, bluff. When time is up, everyone still in votes.': 'Tkhenna2o. Etteham, defe3, kezzib. Lamma yekhlas el wa2t, li ba3don jowwa byesawwto.',
    'Tap ✓ on the right answer.': 'Da22 ✓ 3al jawab el sa7.', 'The challenge link will stop working too.': 'Link el ta7adde ra7 yew2af kamen.',
    'The results of this game will be gone for good.': 'Nateyij hal le3be ra7 tetla3 w ma terja3.', 'The town sleeps. Someone doesn\'t.': 'El day3a nayme. Fi 7ada fey2an.',
    'They are logged out and cannot log in until you turn them back on. Their quizzes and reports stay.': 'Byetla3o w ma fiyon yfoutou la terja3 tshaghghelon. Quizzeton w taqariron bya2o.',
    'They pick one word on their phone. Guess right and they steal the round.': 'Byna22o kelme 3a telephonon. Eza zabtet, byesr2o el jawle.',
    'They took over the town.': 'Akhado el day3a.', 'They were not Mafia. They were': 'Ma kan Mafia. Kan', 'They will be taken out of the game.': 'Ra7 yetla3 mn el le3be.',
    'They will be taken out of the room.': 'Ra7 yetla3 mn el ghorfe.', "This game isn't open here": 'Hal le3be mish maftou7a hon', "This room isn't open here": 'Hal ghorfe mish maftou7a hon',
    'Two are real. Spot the fake.': 'Tnen 7a2i2iyin. Ekshof el kezbe.', 'Two choices, one tap. See how the group splits, and score when you side with the majority.': 'Khayaryn, da22a wa7de. Shouf kif btenkesem el shelle, w khod no2ta eza kenet ma3 el aktariye.',
    'Two doors. Pick one.': 'Babayn. Na22e wa7ad.', 'Two truths and a lie': 'Tnen sa7 w kezbe', 'Type the answer': 'Ekteb el jawab', 'Type your answer on your phone': 'Ekteb jawabak 3a telephonak',
    'What players typed:': 'Shou katabo el le3ibe:',
    'When everyone has read it, the big screen counts down 3, 2, 1. Everyone does the task at the same moment. Then talk it over: who was faking?': 'Lamma kellon ye2rawa, el shashe bt3edd 3, 2, 1. Kellon bya3emlo el mhimme sawa. Ba3den tkhenna2o: min kan 3amel 7alo?',
    'Who is most likely to get lost on a hike? Everyone votes for a player on their phone. Vote with the crowd to score a point.': 'Min aktar wa7ad bydi3 bel hike? Kellon byesawwto 3a telephonon. Sawwet ma3 el aktariye w khod no2ta.',
    'Would you rather': 'Shou btfadel?', 'Would you rather…': 'Shou btfadel…', 'Yalla!': 'Yalla!',
    'You are the only Mafia. Pick who to take.': 'Enta el Mafia el wa7id. Na22e min tekhod.', "You didn't pick": 'Ma na22ayt', 'You draw. They guess. Fast.': 'Enta btersom. Hene by7azzro. Bsor3a.',
    'You have no night power. Listen closely by day and vote out the Mafia.': 'Ma 3andak 2owwe bel lele. Esma3 mnih bel nhar w talle3 el Mafia.',
    'You win the round!': 'Rbe7t el jawle!', 'Your answer': 'Jawabak', 'Your checks': 'Tafatishak', 'Your questions': 'As2iltak', 'You are': 'Enta',
    'Everyone else got a task. When the countdown says go, watch them and copy what they do. Don\\\'t get caught!': 'Kellon akhado mhimme illa enta. Lamma ye2ol yalla, tallaa3 3layhon w 3mol metlon. Ma tenkasheff!',
    'Everyone gets the same secret word, except one player who does not know it. Take turns asking each other about it without saying it, then vote: who is the odd one out?': 'Kellon byekhdo nafs el kelme el sirriye, ella wa7ad ma bya3refa. Es2alo ba3ed 3anna bala ma t2oulouha, w ba3den sawwto: min el gharib?',
    'Everyone gets the same task, like "point at the funniest person", except the faker, who has no idea and has to copy the others. Do it all at once, then vote: who was faking?': 'Kellon byekhdo nafs el mhimme, metl "shawer 3a a7la wa7ad", ella wa7ad 3amel 7alo fehim. Kellon by3emlouha sawa, ba3den sawwto: min kan 3amel 7alo?',
    '⭐ Double points': '⭐ No2at dabel', 'Mixed': 'Mkhalbata', 'Cards': 'El kroute', 'Lebnene 🇱🇧': 'Lebnene 🇱🇧', 'English': 'English',
    '· Double points': '· No2at dabel', '· needs work': '· baddo shaghl', '· closes': '· bisakker', 'Not saved —': 'Ma ensaf —', 'e.g. Knots and Lashings': 'metl: 3o2ad w rbat',
    'The village': 'El day3a', 'is not it. Try again!': 'mish hiyye. Jarreb kamen!'
  });
  P.push(
    [/^Start (.+)$/, 'Yalla: $1'], [/^(\d+) players? · (\d+) to (\d+) players$/, '$1 le3ibe · mn $2 la $3'], [/^(\d+) le3ibe · (\d+) to (\d+) players$/, '$1 le3ibe · mn $2 la $3'],
    [/^(.+) — Fawda$/, '$1 — Fawda'], [/^(.+) is not it\. Try again!$/, '"$1" mish hiyye. Jarreb kamen!'], [/^It was (.+)$/, 'Kenet $1'],
    [/^Logged in as @(.+)$/, 'Fetet ka @$1'], [/^(\d+) seconds? left$/, 'Ba2i $1 tenye'], [/^You are (.+)$/, 'Enta $1']
  );
  Object.assign(T, {
    'Scan to join': 'Scan w fout', 'Most votes': 'Aktar aswet', 'Everyone else wins the round.': 'Kell el ba2iyin byorba7o el jawle.', 'Vote for a player on your phone.': 'Sawwet la la3ib 3a telephonak.',
    'A tie!': 'Ta3edol!', 'Pick one on your phone.': 'Na22e wa7ad 3a telephonak.', 'Show the results now': 'Farje el nateyij hala2',
    'Write a fake answer on your phone that could fool everyone.': 'Ekteb jawab kezb 3a telephonak yemsho 3layh kellon.', 'Done writing': 'Khallast kitebe',
    'Which one is real? Pick it on your phone.': 'Ayya wa7ad el sa7? Na22ih 3a telephonak.', 'Type your guess on your phone.': 'Ekteb ta7zirtak 3a telephonak.',
    'On your phone, write three things about yourself: two true, one made up.': '3a telephonak, ekteb 3 ashya 3annak: tnen sa7, w wa7de mkhattata.',
    'The lie': 'El kezbe', 'Nobody was fooled.': 'Ma 7ada akala.', 'No talking, no sounds! Shout out your guesses.': 'Bala 7ake, bala aswet! W ento 3ayyto ta7ziratkon.',
    'Up': 'Tle3', 'Down': 'Nezel', 'Still on top!': 'Ba3do fo2!', 'Same place': 'Nafs el ma7al', 'No points for you this round': 'Ma fi no2at ilak hal jawle. Ma tez3al.',
    'Ask someone a question about the word without saying it. Then they ask someone else.': 'Es2al 7ada so2al 3an el kelme bala ma t2oulha. W huwwe bis2al ghayro.',
    'No points this round.': 'Ma fi no2at hal jawle.', 'Your fellow Mafia': 'Jama3tak bel Mafia', 'Type a number': 'Ekteb ra2m', 'Closest wins.': 'El a2rab byorba7.',
    'Shout out your guesses!': '3ayyto ta7ziratkon!', 'Colour': 'Lon', 'Guess': '7azzer', 'Try again!': 'Jarreb kamen!', 'Tap the lie.': 'Da22 3al kezbe.',
    'Each night, choose one player to protect (you can pick yourself). If the Mafia pick them, they survive.': 'Kel lele, na22e la3ib te7mih (fik tna22e 7alak). Eza el Mafia na22oh, byeslam.',
    'Background': 'El khalfiye', 'or': 'aw', 'Remove': 'Talle3', 'Hide': 'Khabbe', 'Show': 'Farje', 'Guessed': 'Jebouha', 'Points this round': 'No2at hal jawle',
    'Skip this one': 'Fawwet hayde', 'Got it!': 'Jebta!', 'Who got it?': 'Min jeba?', 'Lock in': 'Sabbet'
  });
  P.push(
    [/^Remove (.+)$/, 'Talle3 $1'], [/^The group caught (.+)$/, 'El shelle kamshet $1'], [/^The group picked (.+)$/, 'El shelle na22et $1'],
    [/^You said (.+)$/, '2olt $1'], [/^The lie was (.+)$/, 'El kezbe kenet $1'], [/^You fooled (.+)$/, 'Akalouha mennak: $1'],
    [/^You acted out (.+)$/, 'Massalt $1'], [/^Everyone who spotted the lie gets (.+)$/, 'Kell min kashaf el kezbe byekhod $1'],
    [/^Which one is (.+)$/, 'Ayya wa7de $1'], [/^(.+) fooled (\d+).*$/, '$1 kazzab 3a $2'], [/^Colour (.+)$/, 'Lon $1']
  );
  const MISS = new Set();
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  function tr(s) {
    const k = norm(s);
    if (!k || !/[A-Za-z]/.test(k)) return null;
    if (T[k]) return T[k];
    for (const [re, to] of P) if (re.test(k)) return k.replace(re, to);
    if (MISS.size < 300 && k.length > 2 && /[a-z]{3}/i.test(k)) MISS.add(k);
    return null;
  }
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, CODE: 1 };
  function node(n) {
    if (n.nodeType === 3) {
      const p = n.parentNode;
      if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[data-nt],[contenteditable]'))) return;
      const t = tr(n.nodeValue);
      if (t !== null) { const m = n.nodeValue.match(/^\s*/)[0], e = n.nodeValue.match(/\s*$/)[0]; n.nodeValue = m + t + e; }
      return;
    }
    if (n.nodeType !== 1 || SKIP[n.nodeName] && n.nodeName !== 'INPUT' && n.nodeName !== 'TEXTAREA') return;
    for (const a of ['placeholder', 'aria-label', 'title']) {
      const v = n.getAttribute && n.getAttribute(a);
      if (v) { const t = tr(v); if (t !== null) n.setAttribute(a, t); }
    }
    if (n.nodeName === 'INPUT' || n.nodeName === 'TEXTAREA') return;
    for (let c = n.firstChild; c; c = c.nextSibling) node(c);
  }

  function start() {
    document.documentElement.classList.add('lang-lb');
    const tt = tr(document.title); if (tt) document.title = tt;
    node(document.body);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') node(m.target);
        else if (m.type === 'attributes') node(m.target);
        else m.addedNodes.forEach(node);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
  }

  window.FW_LB = { G, GROUPS, tr, MISS };
  window.FW_setLang = function (l) {
    try { localStorage.setItem('fw_lang', l); localStorage.setItem('fw_lang_set', '1'); } catch (e) { /* */ }
    location.reload();
  };
  /* the EN / Lebnene switch, added to the top bar of every page */
  function addSwitch() {
    if (document.querySelector('.fw-lang')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'fw-lang'; b.setAttribute('data-nt', '');
    b.setAttribute('aria-label', lang === 'lb' ? 'Switch to English' : 'Switch to Lebanese');
    b.innerHTML = `<span class="${lang === 'en' ? 'on' : ''}">EN</span><span class="${lang === 'lb' ? 'on' : ''}">Lebnene</span>`;
    b.onclick = () => window.FW_setLang(lang === 'lb' ? 'en' : 'lb');
    const host = document.getElementById('host-link');
    if (host) { host.parentNode.insertBefore(b, host); return; }
    const bar = document.querySelector('.nav .wrap, .game-top, .ebar .wrap');
    if (bar) { const sp = bar.querySelector('.user-chip, #user-slot'); if (sp) bar.insertBefore(b, sp); else bar.appendChild(b); }
    else { b.classList.add('float'); document.body.appendChild(b); }
  }
  const ready = () => {
    if (lang === 'lb') start();
    addSwitch();
    if (!document.querySelector('.fw-lang') || document.querySelector('.fw-lang.float')) { const mo = new MutationObserver(() => { const f = document.querySelector('.fw-lang.float'); if (f && document.querySelector('.nav .wrap, .game-top')) { f.remove(); addSwitch(); mo.disconnect(); } }); mo.observe(document.body, { childList: true }); setTimeout(() => mo.disconnect(), 8000); }
  };
  if (document.body) ready(); else document.addEventListener('DOMContentLoaded', ready);
})();
