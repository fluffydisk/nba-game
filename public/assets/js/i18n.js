// ==========================================
// i18n.js - Çoklu Dil Desteği (EN/TR/DE/ES/FR)
// ==========================================
const SUPPORTED_LANGS = ["en", "tr", "de", "es", "fr"];
const DEFAULT_LANG = "en";
const LANG_STORAGE_KEY = "nba-connect-lang";

const translations = {
  en: {
    footer: { copy: "© 2026 hoopknowledge.com", impressum: "Legal Notice", privacy: "Privacy Policy", contact: "Contact", buyMeACoffee: "☕ Buy me a coffee" },
    cookie: { text: "We only use technically necessary storage (login session, language preference). See our", link: "Privacy Policy", ok: "Got it" },
    coffee: { text: "Enjoying the game? A coffee keeps the servers running.", btn: "☕ Buy me a coffee" },
    nav: { title: "NBA Connect", games: "Games", leaderboards: "Leaderboards", challenges: "Challenges", mystats: "Game History" },
    teamHub: {
      back: "← All Teams",
      loading: "Loading team hub…",
      notFound: "Team not found. Redirecting to teams…",
      whoAmI: {
        title: "Who Am I?",
        subtitle: "Guess the mystery {{team}} player from their career path",
        chooseDifficulty: "Choose Difficulty",
        easy: "Easy",
        hard: "Hard",
        inputPlaceholder: "Type a player name…",
        success: "Mastermind! You guessed it! 🏀",
        nextBtn: "Next Player",
        attemptsLabel: "Attempts: {{count}}",
        empty: "No player data available for this team yet.",
        undrafted: "Undrafted",
        columns: {
          player: "Player",
          position: "Position",
          height: "Height",
          country: "Country",
          college: "College",
          draft: "Draft",
          ppg: "PPG",
          awards: "Awards"
        },
        hint: {
          careerTab: "Career Path",
          accoladesTab: "Accolades & Trophies",
          photoTab: "Blurred Photo",
          careerTitle: "Full Career Path",
          accoladesTitle: "Championships & Awards",
          photoTitle: "Blurred Headshot Photo",
          unlocked: "Unlocked",
          unlocksAt: "In {{count}} guesses",
          lockedTabMsg: "Unlocks after {{count}} wrong guesses!",
          noAwards: "No major awards on record"
        },
        stintYearsLabel: "{{team}} Period",
        giveUpBtn: "Give Up",
        gaveUpMsg: "You gave up! The mystery player was {{name}}"
      }
    },
    teamsPage: {
      eyebrow: "30 NBA Teams",
      title: "Choose Your Team",
      subtitle: "Pick an NBA team and guess the mystery player from their career path.",
      searchPlaceholder: "Search teams…",
      loading: "Loading teams…",
      loadError: "Couldn't load teams. Please refresh.",
      noResults: "No teams match your search.",
      resultCount: "{{count}} teams",
      clearSearch: "Clear search"
    },
    leaderboard: { title: "Leaderboard", tabTimeAttack: "Time Attack", tabOnline: "1v1 Matches", timeframeAll: "All-Time", timeframeWeekly: "This Week", noData: "No scores yet. Play a game!", playToGetPlaced: "Play a game to get placed on the list! 🚀", beatTopScore: "Score {score} points to be top of the list! 🏆", rank: "#", player: "Player", score: "Score", date: "Date" },
    mystats: { title: "Game History", gamesPlayed: "Games Played", timeAttackGames: "Time Attack Games", onlineGames: "1v1 Matches", totalCorrect: "Total Correct", bestScore: "Best Score (TA)", winRate: "Win Rate", wins: "Wins", losses: "Losses", noData: "Play some games to see your stats!", guestWarning: "You are viewing local history. Please sign in or create an account to permanently sync and safeguard your game history so you never lose your progress!" },
    challenges: { title: "Challenges", daily: "Daily Challenge", weekly: "Weekly Challenge", findPair: "Find players who played for both teams", yourScore: "Your Score", submitScore: "Submit Score", alreadySubmitted: "Score Submitted!", nextIn: "Next challenge in", leaderboard: "Challenge Leaderboard", noData: "No submissions yet. Play the challenge!" },
    matchmaking: { searching: "Searching for opponent..." },
    connection: { disconnected: "Disconnected. Reconnecting...", error: "Connection error. Retrying...", reconnecting: "Reconnecting..." },
    tutorial: { title: "How to Play", step1Title: "Two teams are shown", step1Desc: "Look at the two NBA teams displayed on the screen.", step2Title: "Name a player", step2Desc: "Type the name of an NBA player who played for BOTH of those teams.", step3Title: "Score points", step3Desc: "Correct answers earn points (and bonus time in Time Attack mode). Wrong guesses cost you!", step4Title: "Challenge others", step4Desc: "Play 1v1 against friends or random opponents, share your scores, and climb the leaderboards!", gotItBtn: "Got it!" },
    hero: {
      title: "Can you find the <span>player</span> who played for both teams?",
      subtitle: "Pick a mode, find the player who played for both teams, and test your memory."
    },
    modes: {
      offline: { title: "Time Attack", desc: "How many links can you find in 60 seconds?" },
      quick: { title: "1v1 Quick Match", desc: "Get matched instantly with a random opponent." },
      lobby: { title: "Join Lobby", desc: "Create a room or join a friend's room." },
      teamHub: { title: "Team Fan Hub", desc: "Think you know your team? Prove it." }

    },
    common: { play: "PLAY", enter: "ENTER", loading: "Loading...", yes: "Yes", no: "No" },
    lobby: {
      tabJoin: "Open Lobbies", tabCreate: "Create Room", defaultRoomName: "Room",
      roomFromName: "{{name}}'s Room",
      roomCodePlaceholder: "Room Code (e.g. AB3X9)", passwordOptionalPlaceholder: "Password (if any)",
      joinWithCodeBtn: "Join with Code", roomNamePlaceholder: "Room name (optional)",
      max2: "2 Players (1v1)", max3: "3 Players (1v1v1)", max4: "4 Players (1v1v1v1)", bo1: "Single Game (BO1)", bo3: "Best of 3", bo5: "Best of 5", bo7: "Best of 7 (Default)",
      privateCheckbox: "Private room (password-protected)", passwordPlaceholder: "Password",
      createRoomBtn: "Create Room", waitingTitle: "Waiting for Opponent",
      sendCodeHint: "Send this code to your friend!", startMatchBtn: "Start Match",
      cancelRoomBtn: "Cancel Room", quitRoomBtn: "Quit Room", playersCount: "{{count}} / {{max}} players",
      noOpenRooms: "No open rooms. Create one!",
      roomListItem: "{{name}} ({{count}}/{{max}}) — Code: {{code}}",
      hostClosedAlert: "The host closed the room."
    },
    game: {
      scoreLabel: "Score", streakLabel: "Streak", foundLabel: "Found", timeLabel: "Time", scoreLabelOnline: "Score (You - Opp.)", youTag: "You", opponentTag: "Opponent", soundOn: "Unmute sound", soundOff: "Mute sound",
      teamALogoAlt: "Team A logo", teamBLogoAlt: "Team B logo",
      teamsLinkBadge: "LINK",
      opponentLabel: "Opponent: {{name}}",
      skipTeamBtn: "🔄 Skip Team", swapTeamsBtn: "Skip Pair ({{count}} left)",
      inputPlaceholder: "Type player name...",
      opponentFoundPreparing: "Opponent found! Preparing match...",
      startingIn: "Starting in: {{count}}", goType: "Type now!",
      youWon: "You made it just in time, point's yours! 🎉",
      opponentWon: "Your opponent typed it first! 😔",
      wrongAnswer: "Wrong player, or they didn't play for both teams! ❌",
      opponentFled: "Your opponent fled the game! Match cancelled.",
      opponentLeftWon: "Opponent left the match, you win! 🏆",
      leaveConfirm: "Are you sure you want to leave the match? Your opponent will win automatically.",
      skipWaitingOpponent: "Waiting for opponent...",
      skipRequested: "✅ Opponent Wants to Skip - Accept",
      correct: "Correct! +5 seconds 🎉", correctEasy: "Correct! +1 Pt • +3s 🟢", correctMedium: "Great! +2 Pts • +5s 🟡", correctHard: "LEGENDARY GUESS! 🔥 +3 Pts • +8s", wrongRunOver: "Wrong! Run over ❌", wrongTimePenalty: "Wrong! -{{seconds}} seconds ❌", timeUp: "Time is up!", seriesWon: "You won the series! 🏆", seriesLost: "You lost the series 😔",
      dataError: "Error: Team data (data/teams.json) hasn't loaded yet or the file is missing! Please check the server/file paths.",
      wrongAnswerAttempts: "Wrong! {{left}} attempt(s) left ❌",
      outOfGuessesMessage: "No attempts left. Waiting for your opponent...",
      roundSkippedMessage: "Both players ran out of attempts — round skipped, no points awarded.",
      bubbleYourGuess: "You guessed: {{name}}",
      bubbleOpponentGuess: "Opponent guessed: {{name}}",
      bubbleYourGuessed: "You guessed: {{name}}",
      bubbleOpponentGuessed: "Opponent guessed: {{name}}",
      bubbleYourNoGuesses: "You're out of attempts",
      bubbleOpponentNoGuesses: "Opponent is out of attempts",
      bubbleYourSkipRequest: "You requested to skip this matchup",
      bubbleOpponentSkipRequest: "Opponent requested to skip this matchup"
    },
    gameover: {
      titleFirstRound: "You stumbled on round one 😅", titleDefault: "Run Over 🏁",
      timeAttackTitle: "Time's Up 🏁", timeAttackKicker: "FINAL SCORE", finalScoreLabel: "Players found:", shareBtn: "📤 Share Your Run", restartBtn: "Play Again"
    },
    onlineGameover: {
      titleWon: "You Won the Series! 🏆",
      titleLost: "You Lost the Series 😔",
      yourGuesses: "Your Correct Guesses",
      opponentGuesses: "Opponent's Correct Guesses",
      noGuesses: "No correct guesses",
      guessItem: "{{name}} — {{teamA}} - {{teamB}}",
      shareBtn: "📤 Share the Match",
      backToMenuBtn: "Back to Menu"
    },
    share: {
      logo: "🏀 NBA CONNECT", champion: "STREAK", label: "CORRECT IN A ROW", timeAttackChampion: "TIME ATTACK", timeAttackLabel: "PLAYERS FOUND",
      actionsLabel: "SHARE", downloadBtn: "📥 Download / Share Image", preparing: "Preparing...",
      copyTextBtn: "Copy Text", copied: "Copied! ✅",
      copyFailed: "Couldn't copy, you can select the text manually.",
      copyLink: "Copy Link", linkCopied: "Link copied! ✅", closeBtn: "Close", linkError: "Couldn't create link, try again.",
      text: "I got {{streak}} correct in a row on NBA Connect! Can you beat me? 🏀",
      timeAttackText: "I found {{score}} players in Time Attack on NBA Connect! Can you beat me? 🏀",
      matchChampion: "MATCH RESULT",
      matchLabel: "FINAL SERIES SCORE",
      matchTextWin: "I won the series {{score}} on NBA Connect! 🏆🏀 Can you beat me?",
      matchTextLose: "Lost the series {{score}} on NBA Connect 😤🏀 Think you can do better?",
      taunts: [
        "Think you can beat me? 😏",
        "Not easy to break, give it a try!",
        "Challenge your friends 👇",
        "Is your NBA memory good enough? Prove it!"
      ]
    },
    auth: {
      modalTitle: "Account",
      panelTitle: "Account",
      signedInAs: "Signed in as",
      manageAccountBtn: "Sign In / Sign Up",
      signOutBtn: "Sign Out",
      signInTab: "Sign In",
      signUpTab: "Sign Up",
      signInBtn: "Sign In",
      signUpBtn: "Create Account", orDivider: "or",
      googleBtn: "Continue with Google",
      emailPlaceholder: "Email",
      passwordPlaceholder: "Password",
      usernamePlaceholder: "Username",
      guestNameFallback: "Guest",
      userId: "User ID: #{{id}}",
      success: {
        signedIn: "Signed in successfully.",
        signedUp: "Account created successfully."
      },
      errors: {
        generic: "Authentication failed. Please try again.",
        missingFields: "Please fill in all required fields.",
        requiredForMode: "Please sign in to use this mode.",
        emailInUse: "This email is already in use.",
        usernameTaken: "This username is already taken.",
        invalidEmail: "Invalid email address.",
        weakPassword: "Password must be at least 6 characters.",
        wrongPassword: "Wrong password.",
        userNotFound: "No user found with this email.",
        popupClosed: "Google sign-in popup was closed."
      }
    },
    accountMenu: {
      howToPlay: "How to Play",
      myStats: "Game History",
      profile: "Profile",
      contactUs: "Contact Us",
      getTheApp: "Get the App",
      mute: "🔊 Sound",
      muted: "🔇 Muted"
    },
    profile: {
      title: "Profile",
      identityTitle: "Identity",
      usernamePlaceholder: "Username",
      avatarUrlPlaceholder: "Avatar image URL (optional)",
      saveBtn: "Save Changes",
      connectedTitle: "Connected Platforms",
      connectedGoogle: "Connected with Google",
      securityTitle: "Change Password",
      currentPasswordPlaceholder: "Current Password",
      newPasswordPlaceholder: "New Password",
      confirmPasswordPlaceholder: "Confirm New Password",
      changePasswordBtn: "Update Password",
      forgotPassword: "Forgot Password?",
      dangerTitle: "Danger Zone",
      deleteAccountDesc: "This permanently deletes your account and all your data (stats, game history, leaderboard entries). This cannot be undone.",
      deleteAccountBtn: "Delete Account",
      deleteAccountConfirm: "Are you sure you want to permanently delete your account? This cannot be undone.",
      deleteAccountSuccess: "Your account has been deleted.",
      deleteAccountError: "Something went wrong while deleting your account. Please try again or contact support.",
      success: {
        saved: "Profile updated successfully.",
        passwordChanged: "Password updated successfully.",
        resetEmailSent: "Password reset email sent."
      },
      errors: {
        usernameTooShort: "Username must be at least 2 characters.",
        invalidAvatarUrl: "Please enter a valid image URL.",
        saveFailed: "Couldn't save your changes. Please try again.",
        missingFields: "Please fill in all password fields.",
        passwordMismatch: "New passwords don't match.",
        weakPassword: "New password must be at least 6 characters.",
        wrongCurrentPassword: "Current password is incorrect.",
        noEmailOnAccount: "No email on this account to reset."
      },
      tabOverview: "Overview",
      tabHistory: "Game History",
      tabCoins: "Coins",
      tabSettings: "Settings",
      coins: "coins",
      gamesPlayed: "Games Played",
      bestScore: "Best Score",
      coinsEarned: "Coins Earned",
      noGames: "No games played yet. Start a game!",
      coinsTotal: "total coins",
      coinsHint: "Coins are earned by making correct guesses — harder players reward more coins!",
      diffEasy: "Easy",
      diffMedium: "Medium",
      diffHard: "Hard",
      coinsComingSoon: "Coming soon: coins from all game modes!"
    },
    errors: {
      ROOM_NOT_FOUND: "Room not found. Check the code.",
      CANNOT_JOIN_OWN_ROOM: "You can't join your own room, wait for another player.",
      ROOM_NOT_WAITING: "This room is full or the game has already started.",
      WRONG_PASSWORD: "Wrong password.",
      ROOM_FULL: "Room is full."
    }
  },

  tr: {
    footer: { copy: "© 2026 hoopknowledge.com", impressum: "Yasal Bilgiler", privacy: "Gizlilik Politikası", contact: "İletişim", buyMeACoffee: "☕ Bana bir kahve ısmarla" },
    cookie: { text: "Yalnızca teknik olarak zorunlu depolama kullanıyoruz (oturum, dil tercihi). Detaylar için:", link: "Gizlilik Politikası", ok: "Anladım" },
    coffee: { text: "Oyunu beğendin mi? Bir kahve sunucuların ayakta kalmasına yardımcı olur.", btn: "☕ Bana bir kahve ısmarla" },
    nav: { title: "NBA Bağlantı", games: "Oyunlar", leaderboards: "Liderlik", challenges: "Görevler", mystats: "Maç Geçmişi" },
    teamHub: {
      back: "← Tüm Takımlar",
      loading: "Takım merkezi yükleniyor…",
      notFound: "Takım bulunamadı. Takımlar sayfasına yönlendiriliyorsun…",
      whoAmI: {
        title: "Ben Kimim?",
        subtitle: "Kariyer yolculuğundan gizemli {{team}} oyuncusunu tahmin et",
        chooseDifficulty: "Zorluk Seç",
        easy: "Kolay",
        hard: "Zor",
        inputPlaceholder: "Bir oyuncu adı yaz…",
        success: "Dahice! Bildin! 🏀",
        nextBtn: "Sıradaki Oyuncu",
        attemptsLabel: "Deneme: {{count}}",
        empty: "Bu takım için henüz oyuncu verisi yok.",
        undrafted: "Draftsız",
        columns: {
          player: "Oyuncu",
          position: "Pozisyon",
          height: "Boy",
          country: "Ülke",
          college: "Üniversite",
          draft: "Draft",
          ppg: "PPG",
          awards: "Ödüller"
        },
        hint: {
          careerTab: "Kariyer Yolu",
          accoladesTab: "Ödüller & Başarılar",
          photoTab: "Blurlu Fotoğraf",
          careerTitle: "Tüm Kariyer Yolu",
          accoladesTitle: "Şampiyonluklar ve Ödüller",
          photoTitle: "Blurlu Oyuncu Fotoğrafı",
          unlocked: "Açıldı",
          unlocksAt: "{{count}} Denemede",
          lockedTabMsg: "Bu ipucu {{count}} yanlış tahminde açılır!",
          noAwards: "Kayıtlı büyük ödül yok"
        },
        stintYearsLabel: "{{team}} Dönemi",
        giveUpBtn: "Pes Et",
        gaveUpMsg: "Pes ettin! Gizemli oyuncu: {{name}}"
      }
    },
    teamsPage: {
      eyebrow: "30 NBA Takımı",
      title: "Takımını Seç",
      subtitle: "Bir NBA takımı seç ve kariyer yolculuğundan gizemli oyuncuyu tahmin et.",
      searchPlaceholder: "Takım ara…",
      loading: "Takımlar yükleniyor…",
      loadError: "Takımlar yüklenemedi. Lütfen sayfayı yenile.",
      noResults: "Aramanla eşleşen takım yok.",
      resultCount: "{{count}} takım",
      clearSearch: "Aramayı temizle"
    },
    leaderboard: { title: "Liderlik", tabTimeAttack: "Zamana Karşı", tabOnline: "1v1 Maçlar", timeframeAll: "Tüm Zamanlar", timeframeWeekly: "Bu Hafta", noData: "Henüz skor yok. Bir oyun oyna!", playToGetPlaced: "Listeye girmek için bir oyun oyna! 🚀", beatTopScore: "Listenin zirvesine çıkmak için {score} puan yap! 🏆", rank: "#", player: "Oyuncu", score: "Skor", date: "Tarih" },
    mystats: { title: "Maç Geçmişim", gamesPlayed: "Oynanan Oyun", timeAttackGames: "Zamana Karşı", onlineGames: "1v1 Maçlar", totalCorrect: "Toplam Doğru", bestScore: "En İyi Skor (TA)", winRate: "Kazanma Oranı", wins: "Galibiyet", losses: "Mağlubiyet", noData: "İstatistiklerin için birkaç oyun oyna!", guestWarning: "Yerel geçmişi görüntülüyorsun. İlerlemeni asla kaybetmemek için lütfen giriş yap veya hesap oluştur; maç geçmişin kalıcı olarak senkronize edilip güvenceye alınsın!" },
    challenges: { title: "Görevler", daily: "Günlük Görev", weekly: "Haftalık Görev", findPair: "İki takımda da oynamış oyuncuları bul", yourScore: "Skorun", submitScore: "Skoru Gönder", alreadySubmitted: "Skor Gönderildi!", nextIn: "Sonraki göreve kalan", leaderboard: "Görev Liderlik Tablosu", noData: "Henüz kayıt yok. Görevi oyna!" },
    matchmaking: { searching: "Rakip aranıyor..." },
    connection: { disconnected: "Bağlantı koptu. Yeniden bağlanılıyor...", error: "Bağlantı hatası. Yeniden deneniyor...", reconnecting: "Yeniden bağlanılıyor..." },
    tutorial: { title: "Nasıl Oynanır", step1Title: "İki takım gösterilir", step1Desc: "Ekrandaki iki NBA takımına bak.", step2Title: "Bir oyuncu söyle", step2Desc: "İKİ takımda da oynamış bir NBA oyuncusunun adını yaz.", step3Title: "Puan kazan", step3Desc: "Doğru cevaplar puan kazandırır (ve Zamana Karşı'nda bonus süre). Yanlış bildiklerin sana kaybettirir!", step4Title: "Meydan oku", step4Desc: "Arkadaşlarına veya rastgele rakiplere karşı 1v1 oyna, skorlarını paylaş ve liderlik tablosuna tırman!", gotItBtn: "Anladım!" },
    hero: {
      title: "İki takımda oynamış <span>oyuncuyu</span> bulabilir misin?",
      subtitle: "Modunu seç, iki takımda da oynamış oyuncuyu bul, hafızanı test et."
    },
    modes: {
      offline: { title: "Zamana Karşı", desc: "60 saniyede kaç bağlantı bulabilirsin?" },
      quick: { title: "1v1 Hızlı Oyun", desc: "Rastgele rakiple anında eşleş." },
      lobby: { title: "Lobiye Katıl", desc: "Oda kur veya arkadaşının odasına katıl." },
      teamHub: { title: "Takım Hayran Merkezi", desc: "Takımını iyi tanıdığını mı düşünüyorsun? Kanıtla." }
    },
    common: { play: "OYNA", enter: "GİR", loading: "Yükleniyor..." },
    lobby: {
      tabJoin: "Açık Lobiler", tabCreate: "Oda Kur", defaultRoomName: "Oda",
      roomFromName: "{{name}}'in Odası",
      roomCodePlaceholder: "Oda Kodu (örn: AB3X9)", passwordOptionalPlaceholder: "Şifre (varsa)",
      joinWithCodeBtn: "Kod İle Katıl", roomNamePlaceholder: "Oda adı (opsiyonel)",
      max2: "2 Kişi (1v1)", max3: "3 Kişi (1v1v1)", max4: "4 Kişi (1v1v1v1)", bo1: "Tek Maç (BO1)", bo3: "BO3", bo5: "BO5", bo7: "BO7 (Varsayılan)",
      privateCheckbox: "Özel oda (şifreli)", passwordPlaceholder: "Şifre",
      createRoomBtn: "Odayı Oluştur", waitingTitle: "Rakip Bekleniyor",
      sendCodeHint: "Bu kodu arkadaşına gönder!", startMatchBtn: "Oyunu Başlat",
      cancelRoomBtn: "Odayı İptal Et", quitRoomBtn: "Odadan Çık", playersCount: "{{count}} / {{max}} oyuncu",
      noOpenRooms: "Açık oda yok. Sen bir tane kur!",
      roomListItem: "{{name}} ({{count}}/{{max}}) — Kod: {{code}}",
      hostClosedAlert: "Host odayı kapattı."
    },
    game: {
      scoreLabel: "Skor", streakLabel: "Seri", foundLabel: "Bulduğun", timeLabel: "Süre", scoreLabelOnline: "Skor (Sen - Rakip)", youTag: "Sen", opponentTag: "Rakip", soundOn: "Sesi aç", soundOff: "Sesi kapat",
      teamALogoAlt: "Takım A logosu", teamBLogoAlt: "Takım B logosu",
      teamsLinkBadge: "BAĞLANTI",
      opponentLabel: "Rakip: {{name}}",
      skipTeamBtn: "🔄 Takımı Atla", swapTeamsBtn: "İkiliyi Geç ({{count}} hak)",
      inputPlaceholder: "Oyuncu adı yazın...",
      opponentFoundPreparing: "Rakip bulundu! Maç hazırlanıyor...",
      startingIn: "Başlıyor: {{count}}", goType: "Yazın!",
      youWon: "Hızır gibi yetiştin, puan senin! 🎉",
      opponentWon: "Rakip senden önce yazdı! 😔",
      wrongAnswer: "Yanlış oyuncu veya bu takımlarda oynamamış! ❌",
      opponentFled: "Rakip oyundan kaçtı! Maç iptal edildi.",
      opponentLeftWon: "Rakip maçı terk etti, kazandın! 🏆",
      leaveConfirm: "Maçı terk etmek istediğine emin misin? Rakibin otomatik kazanacak.",
      skipWaitingOpponent: "Rakip bekleniyor...",
      skipRequested: "✅ Rakip Atlamak İstiyor - Kabul Et",
      correct: "Doğru! +5 saniye 🎉", correctEasy: "Doğru! +1 Puan • +3sn 🟢", correctMedium: "Harika! +2 Puan • +5sn 🟡", correctHard: "EFSANEVİ TAHMİN! 🔥 +3 Puan • +8sn", wrongRunOver: "Yanlış! Run bitti ❌", wrongTimePenalty: "Yanlış! -{{seconds}} saniye ❌", timeUp: "Süre bitti!", seriesWon: "Seriyi kazandın! 🏆", seriesLost: "Seriyi kaybettin 😔",
      dataError: "Hata: Takım verileri (data/teams.json) henüz yüklenmedi veya dosya bulunamadı! Lütfen sunucuyu/dosya yollarını kontrol edin.",
      wrongAnswerAttempts: "Yanlış! {{left}} hakkın kaldı ❌",
      outOfGuessesMessage: "Tahmin hakkın kalmadı. Rakibi bekle...",
      roundSkippedMessage: "İkiniz de tahmin hakkınızı kullandı — tur atlandı, puan verilmedi.",
      bubbleYourGuess: "Doğru bildin: {{name}}",
      bubbleOpponentGuess: "Rakip tahmini: {{name}}",
      bubbleYourGuessed: "Tahminin: {{name}}",
      bubbleOpponentGuessed: "Rakip tahmini: {{name}}",
      bubbleYourNoGuesses: "Tahmin hakkın kalmadı",
      bubbleOpponentNoGuesses: "Rakibin tahmin hakkı kalmadı",
      bubbleYourSkipRequest: "Bu eşleşmeyi atlama isteği gönderdin",
      bubbleOpponentSkipRequest: "Rakip bu eşleşmeyi atlamak istiyor"
    },
    gameover: {
      titleFirstRound: "İlk turda takıldın 😅", titleDefault: "Run Bitti 🏁", timeAttackTitle: "Süre Bitti 🏁",
      timeAttackKicker: "FİNAL SKOR", finalScoreLabel: "Bulduğun oyuncu:", shareBtn: "📤 Run'ı Paylaş", restartBtn: "Yeniden Oyna"
    },
    onlineGameover: {
      titleWon: "Seriyi Kazandın! 🏆",
      titleLost: "Seriyi Kaybettin 😔",
      yourGuesses: "Senin Doğru Bildiklerin",
      opponentGuesses: "Rakibin Doğru Bildikleri",
      noGuesses: "Doğru tahmin yok",
      guessItem: "{{name}} — {{teamA}} - {{teamB}}",
      shareBtn: "📤 Maçı Paylaş",
      backToMenuBtn: "Ana Menüye Dön"
    },
    share: {
      logo: "🏀 NBA BAĞLANTI", champion: "SERİ", label: "ART ARDA DOĞRU BİLDİ", timeAttackChampion: "ZAMANA KARŞI", timeAttackLabel: "BULUNAN OYUNCU",
      actionsLabel: "PAYLAŞ", downloadBtn: "📥 Görseli İndir / Paylaş", preparing: "Hazırlanıyor...",
      copyTextBtn: "Metni Kopyala", copied: "Kopyalandı! ✅",
      copyFailed: "Kopyalanamadı, metni elle seçebilirsin.",
      copyLink: "Bağlantıyı Kopyala", linkCopied: "Bağlantı kopyalandı! ✅", closeBtn: "Kapat", linkError: "Bağlantı oluşturulamadı, tekrar dene.",
      text: "NBA Bağlantı'da art arda {{streak}} doğru bildim! Beni geçebilir misin? 🏀",
      timeAttackText: "NBA Bağlantı Zamana Karşı'da {{score}} oyuncu buldum! Beni geçebilir misin? 🏀",
      matchChampion: "MAÇ SONUCU",
      matchLabel: "SERİ SKORU",
      matchTextWin: "NBA Bağlantı'da seriyi {{score}} kazandım! 🏆🏀 Beni yenebilir misin?",
      matchTextLose: "NBA Bağlantı'da seriyi {{score}} kaybettim 😤🏀 Sen daha iyisini yapabilir misin?",
      taunts: [
        "Beni geçebilir misin? 😏",
        "Bunu kırmak kolay değil, denesene!",
        "Arkadaşlarına meydan oku 👇",
        "NBA hafızan yeterli mi, kanıtla!"
      ]
    },
    auth: {
      modalTitle: "Hesap",
      panelTitle: "Hesap",
      signedInAs: "Oturum",
      manageAccountBtn: "Giriş Yap / Kayıt Ol",
      signOutBtn: "Çıkış Yap",
      signInTab: "Giriş Yap",
      signUpTab: "Kayıt Ol",
      signInBtn: "Giriş Yap",
      signUpBtn: "Hesap Oluştur", orDivider: "veya",
      googleBtn: "Google ile Devam Et",
      emailPlaceholder: "E-posta",
      passwordPlaceholder: "Şifre",
      usernamePlaceholder: "Kullanıcı adı",
      guestNameFallback: "Misafir",
      userId: "User ID: #{{id}}",
      success: {
        signedIn: "Giriş başarılı.",
        signedUp: "Hesap başarıyla oluşturuldu."
      },
      errors: {
        generic: "Kimlik doğrulama başarısız. Tekrar dene.",
        missingFields: "Lütfen tüm alanları doldur.",
        requiredForMode: "Bu mod için giriş yapman gerekiyor.",
        emailInUse: "Bu e-posta zaten kullanılıyor.",
        usernameTaken: "Bu kullanıcı adı zaten alınmış.",
        invalidEmail: "Geçersiz e-posta adresi.",
        weakPassword: "Şifre en az 6 karakter olmalı.",
        wrongPassword: "Şifre yanlış.",
        userNotFound: "Bu e-posta ile kullanıcı bulunamadı.",
        popupClosed: "Google giriş penceresi kapatıldı."
      }
    },
    accountMenu: {
      howToPlay: "Nasıl Oynanır",
      myStats: "Maç Geçmişim",
      contactUs: "Bize Ulaşın",
      getTheApp: "Uygulamayı Al",
      mute: "🔊 Ses",
      muted: "🔇 Sessiz"
    },
    errors: {
      ROOM_NOT_FOUND: "Oda bulunamadı. Kodu kontrol et.",
      CANNOT_JOIN_OWN_ROOM: "Kendi odana katılamazsın, başka bir oyuncu beklemelisin.",
      ROOM_NOT_WAITING: "Bu oda dolu veya oyun çoktan başlamış.",
      WRONG_PASSWORD: "Şifre yanlış.",
      ROOM_FULL: "Oda dolu."
    }
  },

  de: {
    footer: { copy: "© 2026 hoopknowledge.com", impressum: "Impressum", privacy: "Datenschutz", contact: "Kontakt", buyMeACoffee: "☕ Spendier mir einen Kaffee" },
    cookie: { text: "Wir verwenden ausschließlich technisch notwendige Speicherung (Login-Sitzung, Spracheinstellung). Mehr dazu in unserer", link: "Datenschutzerklärung", ok: "Verstanden" },
    coffee: { text: "Gefällt dir das Spiel? Ein Kaffee hält die Server am Laufen.", btn: "☕ Spendier mir einen Kaffee" },
    nav: { title: "NBA Verbindung", games: "Spiele", leaderboards: "Bestenliste", challenges: "Herausforderungen", mystats: "Spielverlauf" },
    teamHub: {
      back: "← Alle Teams",
      loading: "Team-Hub wird geladen…",
      notFound: "Team nicht gefunden. Weiterleitung zur Teamübersicht…",
      whoAmI: {
        title: "Wer bin ich?",
        subtitle: "Errate den mysteriösen {{team}}-Spieler anhand seiner Stationen",
        chooseDifficulty: "Schwierigkeit wählen",
        easy: "Leicht",
        hard: "Schwer",
        inputPlaceholder: "Spielernamen eingeben…",
        success: "Genial! Du hast es erraten! 🏀",
        nextBtn: "Nächster Spieler",
        attemptsLabel: "Versuche: {{count}}",
        empty: "Für dieses Team sind noch keine Spielerdaten verfügbar.",
        undrafted: "Undrafted",
        columns: {
          player: "Spieler",
          position: "Position",
          height: "Größe",
          country: "Land",
          college: "College",
          draft: "Draft",
          ppg: "PPG",
          awards: "Auszeichnungen"
        },
        hint: {
          careerTab: "Karriereweg",
          accoladesTab: "Erfolge & Trophäen",
          photoTab: "Verschwommenes Foto",
          careerTitle: "Vollständiger Karriereweg",
          accoladesTitle: "Meisterschaften & Auszeichnungen",
          photoTitle: "Verschwommenes Spielerfoto",
          unlocked: "Freigeschaltet",
          unlocksAt: "In {{count}} Versuchen",
          lockedTabMsg: "Wird nach {{count}} falschen Versuchen freigeschaltet!",
          noAwards: "Keine großen Auszeichnungen verzeichnet"
        },
        stintYearsLabel: "{{team}}-Zeitraum",
        giveUpBtn: "Aufgeben",
        gaveUpMsg: "Du hast aufgegeben! Der gesuchte Spieler war {{name}}"
      }
    },
    teamsPage: {
      eyebrow: "30 NBA-Teams",
      title: "Wähle dein Team",
      subtitle: "Wähle ein NBA-Team und errate den Mystery-Spieler anhand seiner Karrierestationen.",
      searchPlaceholder: "Team suchen…",
      loading: "Teams werden geladen…",
      loadError: "Teams konnten nicht geladen werden. Bitte aktualisieren.",
      noResults: "Keine Teams gefunden.",
      resultCount: "{{count}} Teams",
      clearSearch: "Suche zurücksetzen"
    },
    leaderboard: { title: "Bestenliste", tabTimeAttack: "Zeitangriff", tabOnline: "1v1-Matches", timeframeAll: "Allzeit", timeframeWeekly: "Diese Woche", noData: "Noch keine Punkte. Spiel eine Runde!", playToGetPlaced: "Spiel eine Runde, um auf die Liste zu kommen! 🚀", beatTopScore: "Erziele {score} Punkte, um die Liste anzuführen! 🏆", rank: "#", player: "Spieler", score: "Punkte", date: "Datum" },
    matchmaking: { searching: "Gegner wird gesucht..." },
    connection: { disconnected: "Verbindung getrennt. Wiederverbinde...", error: "Verbindungsfehler. Versuche erneut...", reconnecting: "Wiederverbinde..." },
    tutorial: { title: "So wird gespielt", step1Title: "Zwei Teams werden angezeigt", step1Desc: "Sieh dir die beiden NBA-Teams auf dem Bildschirm an.", step2Title: "Nenne einen Spieler", step2Desc: "Gib den Namen eines NBA-Spielers ein, der für BEIDE Teams gespielt hat.", step3Title: "Punkte sammeln", step3Desc: "Richtige Antworten geben Punkte (und Bonuszeit im Zeitangriff-Modus). Falsche Antworten kosten dich etwas!", step4Title: "Andere herausfordern", step4Desc: "Spiele 1v1 gegen Freunde oder zufällige Gegner, teile deine Ergebnisse und erklimme die Bestenliste!", gotItBtn: "Verstanden!" },
    hero: {
      title: "Kannst du den <span>Spieler</span> finden, der für beide Teams gespielt hat?",
      subtitle: "Wähle einen Modus, finde den Spieler, der für beide Teams gespielt hat, und teste dein Gedächtnis."
    },
    modes: {
      offline: { title: "Zeitangriff", desc: "Wie viele Verbindungen findest du in 60 Sekunden?" },
      quick: { title: "1v1-Schnellspiel", desc: "Werde sofort mit einem zufälligen Gegner gematcht." },
      lobby: { title: "Lobby beitreten", desc: "Erstelle einen Raum oder tritt dem Raum eines Freundes bei." },
      teamHub: { title: "Team-Fan-Hub", desc: "Glaubst du, dein Team zu kennen? Beweis es." }
    },
    common: { play: "SPIELEN", enter: "BETRETEN" },
    lobby: {
      tabJoin: "Offene Lobbys", tabCreate: "Raum erstellen", defaultRoomName: "Raum",
      roomFromName: "Raum von {{name}}",
      roomCodePlaceholder: "Raumcode (z. B. AB3X9)", passwordOptionalPlaceholder: "Passwort (falls vorhanden)",
      joinWithCodeBtn: "Mit Code beitreten", roomNamePlaceholder: "Raumname (optional)",
      max2: "2 Spieler (1v1)", max3: "3 Spieler (1v1v1)", max4: "4 Spieler (1v1v1v1)", bo1: "Einzelspiel (BO1)", bo3: "Best of 3", bo5: "Best of 5", bo7: "Best of 7 (Standard)",
      privateCheckbox: "Privater Raum (passwortgeschützt)", passwordPlaceholder: "Passwort",
      createRoomBtn: "Raum erstellen", waitingTitle: "Warte auf Gegner",
      sendCodeHint: "Sende diesen Code an deinen Freund!", startMatchBtn: "Spiel starten",
      cancelRoomBtn: "Raum abbrechen", quitRoomBtn: "Raum verlassen", playersCount: "{{count}} / {{max}} Spieler",
      noOpenRooms: "Keine offenen Räume. Erstelle einen!",
      roomListItem: "{{name}} ({{count}}/{{max}}) — Code: {{code}}",
      hostClosedAlert: "Der Host hat den Raum geschlossen."
    },
    game: {
      scoreLabel: "Punktzahl", streakLabel: "Serie", foundLabel: "Gefunden", timeLabel: "Zeit", scoreLabelOnline: "Punktzahl (Du - Gegner)", youTag: "Du", opponentTag: "Gegner", soundOn: "Ton einschalten", soundOff: "Ton ausschalten",
      teamALogoAlt: "Team-A-Logo", teamBLogoAlt: "Team-B-Logo",
      teamsLinkBadge: "VERBINDUNG",
      opponentLabel: "Gegner: {{name}}",
      skipTeamBtn: "🔄 Team überspringen", swapTeamsBtn: "Paar überspringen ({{count}} übrig)",
      inputPlaceholder: "Spielernamen eingeben...",
      opponentFoundPreparing: "Gegner gefunden! Spiel wird vorbereitet...",
      startingIn: "Start in: {{count}}", goType: "Jetzt tippen!",
      youWon: "Gerade noch geschafft, der Punkt gehört dir! 🎉",
      opponentWon: "Dein Gegner war schneller! 😔",
      wrongAnswer: "Falscher Spieler oder er hat nicht für beide Teams gespielt! ❌",
      opponentFled: "Dein Gegner ist geflohen! Spiel abgebrochen.",
      opponentLeftWon: "Gegner hat das Match verlassen, du gewinnst! 🏆",
      leaveConfirm: "Bist du sicher, dass du das Match verlassen willst? Dein Gegner gewinnt automatisch.",
      skipWaitingOpponent: "Warte auf Gegner...",
      skipRequested: "✅ Gegner möchte überspringen - Akzeptieren",
      correct: "Richtig! +5 Sekunden 🎉", correctEasy: "Richtig! +1 Pkt • +3s 🟢", correctMedium: "Super! +2 Pkt • +5s 🟡", correctHard: "LEGENDE! 🔥 +3 Pkt • +8s", wrongRunOver: "Falsch! Run vorbei ❌", wrongTimePenalty: "Falsch! -{{seconds}} Sekunden ❌", timeUp: "Zeit abgelaufen!", seriesWon: "Du hast die Serie gewonnen! 🏆", seriesLost: "Du hast die Serie verloren 😔",
      dataError: "Fehler: Teamdaten (data/teams.json) wurden noch nicht geladen oder die Datei fehlt! Bitte Server/Dateipfade prüfen.",
      wrongAnswerAttempts: "Falsch! Noch {{left}} Versuch(e) übrig ❌",
      outOfGuessesMessage: "Keine Versuche mehr übrig. Warte auf deinen Gegner...",
      roundSkippedMessage: "Beide Spieler haben keine Versuche mehr — Runde übersprungen, keine Punkte vergeben.",
      bubbleYourGuess: "Dein Tipp: {{name}}",
      bubbleOpponentGuess: "Tipp des Gegners: {{name}}",
      bubbleYourGuessed: "Dein Tipp: {{name}}",
      bubbleOpponentGuessed: "Tipp des Gegners: {{name}}",
      bubbleYourNoGuesses: "Du hast keine Versuche mehr",
      bubbleOpponentNoGuesses: "Dein Gegner hat keine Versuche mehr",
      bubbleYourSkipRequest: "Du hast das Uberspringen angefragt",
      bubbleOpponentSkipRequest: "Dein Gegner mochte diese Paarung uberspringen"
    },
    gameover: {
      titleFirstRound: "In Runde eins gescheitert 😅", titleDefault: "Run vorbei 🏁", timeAttackTitle: "Zeit abgelaufen 🏁",
      timeAttackKicker: "ENDERGEBNIS", finalScoreLabel: "Gefundene Spieler:", shareBtn: "📤 Run teilen", restartBtn: "Nochmal spielen"
    },
    onlineGameover: {
      titleWon: "Du hast die Serie gewonnen! 🏆",
      titleLost: "Du hast die Serie verloren 😔",
      yourGuesses: "Deine richtigen Antworten",
      opponentGuesses: "Richtige Antworten des Gegners",
      noGuesses: "Keine richtigen Antworten",
      guessItem: "{{name}} — {{teamA}} - {{teamB}}",
      shareBtn: "📤 Match teilen",
      backToMenuBtn: "Zurück zum Menü"
    },
    share: {
      logo: "🏀 NBA VERBINDUNG", champion: "SERIE", label: "IN FOLGE RICHTIG", timeAttackChampion: "ZEITANGRIFF", timeAttackLabel: "GEFUNDENE SPIELER",
      actionsLabel: "TEILEN", downloadBtn: "📥 Bild herunterladen / teilen", preparing: "Wird vorbereitet...",
      copyTextBtn: "Text kopieren", copied: "Kopiert! ✅",
      copyFailed: "Konnte nicht kopiert werden, du kannst den Text manuell auswählen.",
      copyLink: "Link kopieren", linkCopied: "Link kopiert! ✅", closeBtn: "Schließen", linkError: "Link konnte nicht erstellt werden, versuch es erneut.",
      text: "Ich habe bei NBA Verbindung {{streak}} in Folge richtig! Schaffst du mehr? 🏀",
      timeAttackText: "Ich habe im Zeitangriff bei NBA Verbindung {{score}} Spieler gefunden! Schaffst du mehr? 🏀",
      matchChampion: "MATCHERGEBNIS",
      matchLabel: "ENDSTAND DER SERIE",
      matchTextWin: "Ich habe die Serie bei NBA Verbindung mit {{score}} gewonnen! 🏆🏀 Schaffst du das auch?",
      matchTextLose: "Ich habe die Serie bei NBA Verbindung mit {{score}} verloren 😤🏀 Kannst du es besser?",
      taunts: [
        "Glaubst du, du kannst mich schlagen? 😏",
        "Nicht leicht zu knacken, versuch's mal!",
        "Fordere deine Freunde heraus 👇",
        "Reicht dein NBA-Gedächtnis? Beweis es!"
      ]
    },
    auth: {
      modalTitle: "Konto",
      panelTitle: "Konto",
      signedInAs: "Angemeldet als",
      manageAccountBtn: "Anmelden / Registrieren",
      signOutBtn: "Abmelden",
      signInTab: "Anmelden",
      signUpTab: "Registrieren",
      signInBtn: "Anmelden",
      signUpBtn: "Konto erstellen", orDivider: "oder",
      googleBtn: "Mit Google fortfahren",
      emailPlaceholder: "E-Mail",
      passwordPlaceholder: "Passwort",
      usernamePlaceholder: "Benutzername",
      guestNameFallback: "Gast",
      userId: "User ID: #{{id}}",
      success: {
        signedIn: "Erfolgreich angemeldet.",
        signedUp: "Konto erfolgreich erstellt."
      },
      errors: {
        generic: "Authentifizierung fehlgeschlagen. Bitte erneut versuchen.",
        missingFields: "Bitte alle erforderlichen Felder ausfüllen.",
        requiredForMode: "Bitte melde dich für diesen Modus an.",
        emailInUse: "Diese E-Mail wird bereits verwendet.",
        usernameTaken: "Dieser Benutzername ist bereits vergeben.",
        invalidEmail: "Ungültige E-Mail-Adresse.",
        weakPassword: "Das Passwort muss mindestens 6 Zeichen lang sein.",
        wrongPassword: "Falsches Passwort.",
        userNotFound: "Kein Benutzer mit dieser E-Mail gefunden.",
        popupClosed: "Google-Anmeldefenster wurde geschlossen."
      }
    },
    accountMenu: {
      howToPlay: "So wird gespielt",
      myStats: "Spielverlauf",
      contactUs: "Kontakt",
      getTheApp: "App holen",
      mute: "🔊 Ton",
      muted: "🔇 Stumm"
    },
    errors: {
      ROOM_NOT_FOUND: "Raum nicht gefunden. Code überprüfen.",
      CANNOT_JOIN_OWN_ROOM: "Du kannst deinem eigenen Raum nicht beitreten, warte auf einen anderen Spieler.",
      ROOM_NOT_WAITING: "Dieser Raum ist voll oder das Spiel hat bereits begonnen.",
      WRONG_PASSWORD: "Falsches Passwort.",
      ROOM_FULL: "Raum ist voll."
    }
  },

  es: {
    footer: { copy: "© 2026 hoopknowledge.com", impressum: "Aviso Legal", privacy: "Privacidad", contact: "Contacto", buyMeACoffee: "☕ Invítame un café" },
    cookie: { text: "Solo utilizamos almacenamiento técnicamente necesario (sesión de acceso, preferencia de idioma). Más información en nuestra", link: "Política de Privacidad", ok: "Entendido" },
    coffee: { text: "¿Te gusta el juego? Un café ayuda a mantener los servidores en marcha.", btn: "☕ Invítame un café" },
    nav: { title: "NBA Conexión", games: "Juegos", leaderboards: "Clasificación", challenges: "Retos", mystats: "Historial de Partidas" },
    teamHub: {
      back: "← Todos los equipos",
      loading: "Cargando el centro del equipo…",
      notFound: "Equipo no encontrado. Redirigiendo a la lista de equipos…",
      whoAmI: {
        title: "¿Quién soy?",
        subtitle: "Adivina al jugador misterioso de {{team}} por su trayectoria",
        chooseDifficulty: "Elige la dificultad",
        easy: "Fácil",
        hard: "Difícil",
        inputPlaceholder: "Escribe el nombre de un jugador…",
        success: "¡Genial! ¡Lo adivinaste! 🏀",
        nextBtn: "Siguiente jugador",
        attemptsLabel: "Intentos: {{count}}",
        empty: "Aún no hay datos de jugadores para este equipo.",
        undrafted: "No drafteado",
        columns: {
          player: "Jugador",
          position: "Posición",
          height: "Altura",
          country: "País",
          college: "Universidad",
          draft: "Draft",
          ppg: "PPG",
          awards: "Premios"
        },
        hint: {
          careerTab: "Trayectoria",
          accoladesTab: "Títulos y Premios",
          photoTab: "Foto Borrosa",
          careerTitle: "Trayectoria Completa",
          accoladesTitle: "Campeonatos y Premios",
          photoTitle: "Foto Borrosa del Jugador",
          unlocked: "Desbloqueado",
          unlocksAt: "En {{count}} intentos",
          lockedTabMsg: "¡Se desbloquea tras {{count}} intentos fallidos!",
          noAwards: "Sin premios importantes registrados"
        },
        stintYearsLabel: "Periodo en {{team}}",
        giveUpBtn: "Rendirse",
        gaveUpMsg: "¡Te rendiste! El jugador misterioso era {{name}}"
      }
    },
    teamsPage: {
      eyebrow: "30 equipos de la NBA",
      title: "Elige tu equipo",
      subtitle: "Elige un equipo de la NBA y adivina al jugador misterioso por su trayectoria.",
      searchPlaceholder: "Buscar equipos…",
      loading: "Cargando equipos…",
      loadError: "No se pudieron cargar los equipos. Actualiza la página.",
      noResults: "Ningún equipo coincide con tu búsqueda.",
      resultCount: "{{count}} equipos",
      clearSearch: "Borrar búsqueda"
    },
    leaderboard: { title: "Clasificación", tabTimeAttack: "Contrarreloj", tabOnline: "Partidas 1v1", timeframeAll: "General", timeframeWeekly: "Esta Semana", noData: "Aún no hay puntuaciones. ¡Juega una partida!", playToGetPlaced: "¡Juega una partida para entrar en la lista! 🚀", beatTopScore: "¡Consigue {score} puntos para ser el número uno! 🏆", rank: "#", player: "Jugador", score: "Puntuación", date: "Fecha" },
    matchmaking: { searching: "Buscando oponente..." },
    connection: { disconnected: "Desconectado. Reconectando...", error: "Error de conexión. Reintentando...", reconnecting: "Reconectando..." },
    tutorial: { title: "Cómo jugar", step1Title: "Se muestran dos equipos", step1Desc: "Mira los dos equipos NBA que aparecen en la pantalla.", step2Title: "Nombra un jugador", step2Desc: "Escribe el nombre de un jugador NBA que haya jugado en AMBOS equipos.", step3Title: "Gana puntos", step3Desc: "Las respuestas correctas dan puntos (y tiempo extra en el modo Contrarreloj). ¡Las incorrectas te cuestan!", step4Title: "Desafía a otros", step4Desc: "Juega 1v1 contra amigos u oponentes aleatorios, comparte tus resultados y ¡sube en la clasificación!", gotItBtn: "¡Entendido!" },
    hero: {
      title: "¿Puedes encontrar al <span>jugador</span> que jugó en ambos equipos?",
      subtitle: "Elige un modo, encuentra al jugador que jugó en ambos equipos y pon a prueba tu memoria."
    },
    modes: {
      offline: { title: "Contrarreloj", desc: "¿Cuántas conexiones puedes encontrar en 60 segundos?" },
      quick: { title: "1v1 Partida Rápida", desc: "Emparéjate al instante con un oponente aleatorio." },
      lobby: { title: "Unirse al Lobby", desc: "Crea una sala o únete a la sala de un amigo." },
      teamHub: { title: "Centro de Aficionados", desc: "¿Crees que conoces a tu equipo? Demuéstralo." }
    },
    common: { play: "JUGAR", enter: "ENTRAR" },
    lobby: {
      tabJoin: "Lobbies Abiertos", tabCreate: "Crear Sala", defaultRoomName: "Sala",
      roomFromName: "Sala de {{name}}",
      roomCodePlaceholder: "Código de Sala (ej: AB3X9)", passwordOptionalPlaceholder: "Contraseña (si tiene)",
      joinWithCodeBtn: "Unirse con Código", roomNamePlaceholder: "Nombre de la sala (opcional)",
      max2: "2 Jugadores (1v1)", max3: "3 Jugadores (1v1v1)", max4: "4 Jugadores (1v1v1v1)", bo1: "Partida Única (BO1)", bo3: "Al Mejor de 3", bo5: "Al Mejor de 5", bo7: "Al Mejor de 7 (Predeterminado)",
      privateCheckbox: "Sala privada (con contraseña)", passwordPlaceholder: "Contraseña",
      createRoomBtn: "Crear Sala", waitingTitle: "Esperando Oponente",
      sendCodeHint: "¡Envía este código a tu amigo!", startMatchBtn: "Iniciar Partida",
      cancelRoomBtn: "Cancelar Sala", quitRoomBtn: "Salir de la Sala", playersCount: "{{count}} / {{max}} jugadores",
      noOpenRooms: "No hay salas abiertas. ¡Crea una!",
      roomListItem: "{{name}} ({{count}}/{{max}}) — Código: {{code}}",
      hostClosedAlert: "El anfitrión cerró la sala."
    },
    game: {
      scoreLabel: "Puntuación", streakLabel: "Racha", foundLabel: "Encontrados", timeLabel: "Tiempo", scoreLabelOnline: "Puntuación (Tú - Rival)", youTag: "Tú", opponentTag: "Rival", soundOn: "Activar sonido", soundOff: "Silenciar sonido",
      teamALogoAlt: "Logo del Equipo A", teamBLogoAlt: "Logo del Equipo B",
      teamsLinkBadge: "CONEXIÓN",
      opponentLabel: "Rival: {{name}}",
      skipTeamBtn: "🔄 Saltar Equipo", swapTeamsBtn: "Saltar pareja ({{count}} restantes)",
      inputPlaceholder: "Escribe el nombre del jugador...",
      opponentFoundPreparing: "¡Oponente encontrado! Preparando partida...",
      startingIn: "Empieza en: {{count}}", goType: "¡Escribe ya!",
      youWon: "¡Llegaste justo a tiempo, el punto es tuyo! 🎉",
      opponentWon: "¡Tu oponente escribió primero! 😔",
      wrongAnswer: "¡Jugador incorrecto o no jugó en ambos equipos! ❌",
      opponentFled: "¡Tu oponente huyó del juego! Partida cancelada.",
      opponentLeftWon: "¡El oponente abandonó la partida, ganaste! 🏆",
      leaveConfirm: "¿Seguro que quieres abandonar la partida? Tu oponente ganará automáticamente.",
      skipWaitingOpponent: "Esperando oponente...",
      skipRequested: "✅ El Oponente Quiere Saltar - Aceptar",
      correct: "¡Correcto! +5 segundos 🎉", correctEasy: "¡Correcto! +1 Pto • +3s 🟢", correctMedium: "¡Bien! +2 Ptos • +5s 🟡", correctHard: "¡LEYENDA! 🔥 +3 Ptos • +8s", wrongRunOver: "¡Incorrecto! Racha terminada ❌", wrongTimePenalty: "¡Incorrecto! -{{seconds}} segundos ❌", timeUp: "¡Se acabó el tiempo!", seriesWon: "¡Ganaste la serie! 🏆", seriesLost: "Perdiste la serie 😔",
      dataError: "Error: los datos de equipos (data/teams.json) aún no se han cargado o falta el archivo. Revisa el servidor/rutas de archivo.",
      wrongAnswerAttempts: "¡Incorrecto! Quedan {{left}} intento(s) ❌",
      outOfGuessesMessage: "No quedan intentos. Esperando a tu oponente...",
      roundSkippedMessage: "Ambos jugadores se quedaron sin intentos — ronda omitida, sin puntos.",
      bubbleYourGuess: "Tu intento: {{name}}",
      bubbleOpponentGuess: "Intento del rival: {{name}}",
      bubbleYourGuessed: "Tu intento: {{name}}",
      bubbleOpponentGuessed: "Intento del rival: {{name}}",
      bubbleYourNoGuesses: "Te quedaste sin intentos",
      bubbleOpponentNoGuesses: "Tu rival se quedó sin intentos",
      bubbleYourSkipRequest: "Pediste saltar este enfrentamiento",
      bubbleOpponentSkipRequest: "Tu rival quiere saltar este enfrentamiento"
    },
    gameover: {
      titleFirstRound: "Fallaste en la primera ronda 😅", titleDefault: "Racha Terminada 🏁", timeAttackTitle: "Tiempo Agotado 🏁",
      timeAttackKicker: "PUNTUACIÓN FINAL", finalScoreLabel: "Jugadores encontrados:", shareBtn: "📤 Compartir Racha", restartBtn: "Jugar de Nuevo"
    },
    onlineGameover: {
      titleWon: "¡Ganaste la serie! 🏆",
      titleLost: "Perdiste la serie 😔",
      yourGuesses: "Tus aciertos",
      opponentGuesses: "Aciertos del rival",
      noGuesses: "Sin aciertos",
      guessItem: "{{name}} — {{teamA}} - {{teamB}}",
      shareBtn: "📤 Compartir partido",
      backToMenuBtn: "Volver al menú"
    },
    share: {
      logo: "🏀 NBA CONEXIÓN", champion: "RACHA", label: "CORRECTAS SEGUIDAS", timeAttackChampion: "CONTRARRELOJ", timeAttackLabel: "JUGADORES ENCONTRADOS",
      actionsLabel: "COMPARTIR", downloadBtn: "📥 Descargar / Compartir Imagen", preparing: "Preparando...",
      copyTextBtn: "Copiar Texto", copied: "¡Copiado! ✅",
      copyFailed: "No se pudo copiar, puedes seleccionar el texto manualmente.",
      copyLink: "Copiar Enlace", linkCopied: "¡Enlace copiado! ✅", closeBtn: "Cerrar", linkError: "No se pudo crear el enlace, inténtalo de nuevo.",
      text: "¡Acerté {{streak}} seguidas en NBA Conexión! ¿Puedes superarme? 🏀",
      timeAttackText: "¡Encontré {{score}} jugadores en Contrarreloj de NBA Conexión! ¿Puedes superarme? 🏀",
      matchChampion: "RESULTADO DEL PARTIDO",
      matchLabel: "MARCADOR FINAL DE LA SERIE",
      matchTextWin: "¡Gané la serie {{score}} en NBA Conexión! 🏆🏀 ¿Puedes superarme?",
      matchTextLose: "Perdí la serie {{score}} en NBA Conexión 😤🏀 ¿Puedes hacerlo mejor?",
      taunts: [
        "¿Crees que puedes superarme? 😏",
        "No es fácil de romper, ¡inténtalo!",
        "Reta a tus amigos 👇",
        "¿Tu memoria de la NBA es suficiente? ¡Demuéstralo!"
      ]
    },
    auth: {
      modalTitle: "Cuenta",
      panelTitle: "Cuenta",
      signedInAs: "Sesión como",
      manageAccountBtn: "Iniciar sesión / Registrarse",
      signOutBtn: "Cerrar sesión",
      signInTab: "Iniciar sesión",
      signUpTab: "Registrarse",
      signInBtn: "Iniciar sesión",
      signUpBtn: "Crear cuenta", orDivider: "o",
      googleBtn: "Continuar con Google",
      emailPlaceholder: "Correo",
      passwordPlaceholder: "Contraseña",
      usernamePlaceholder: "Nombre de usuario",
      guestNameFallback: "Invitado",
      userId: "User ID: #{{id}}",
      success: {
        signedIn: "Inicio de sesión exitoso.",
        signedUp: "Cuenta creada con éxito."
      },
      errors: {
        generic: "La autenticación falló. Inténtalo de nuevo.",
        missingFields: "Completa todos los campos obligatorios.",
        requiredForMode: "Inicia sesión para usar este modo.",
        emailInUse: "Este correo ya está en uso.",
        usernameTaken: "Este nombre de usuario ya está en uso.",
        invalidEmail: "Correo inválido.",
        weakPassword: "La contraseña debe tener al menos 6 caracteres.",
        wrongPassword: "Contraseña incorrecta.",
        userNotFound: "No existe una cuenta con este correo.",
        popupClosed: "Se cerró la ventana de Google."
      }
    },
    accountMenu: {
      howToPlay: "Cómo jugar",
      myStats: "Historial de Partidas",
      contactUs: "Contáctanos",
      getTheApp: "Consigue la app",
      mute: "🔊 Sonido",
      muted: "🔇 Silenciado"
    },
    errors: {
      ROOM_NOT_FOUND: "Sala no encontrada. Revisa el código.",
      CANNOT_JOIN_OWN_ROOM: "No puedes unirte a tu propia sala, espera a otro jugador.",
      ROOM_NOT_WAITING: "Esta sala está llena o el juego ya comenzó.",
      WRONG_PASSWORD: "Contraseña incorrecta.",
      ROOM_FULL: "Sala llena."
    }
  },

  fr: {
    footer: { copy: "© 2026 hoopknowledge.com", impressum: "Mentions légales", privacy: "Confidentialité", contact: "Contact", buyMeACoffee: "☕ Offre-moi un café" },
    cookie: { text: "Nous utilisons uniquement un stockage techniquement nécessaire (session de connexion, préférence de langue). Voir notre", link: "Politique de Confidentialité", ok: "Compris" },
    coffee: { text: "Tu aimes le jeu ? Un café aide à faire tourner les serveurs.", btn: "☕ Offre-moi un café" },
    nav: { title: "NBA Connexion", games: "Jeux", leaderboards: "Classement", challenges: "Défis", mystats: "Historique des Parties" },
    teamHub: {
      back: "← Toutes les équipes",
      loading: "Chargement de l'espace équipe…",
      notFound: "Équipe introuvable. Redirection vers la liste des équipes…",
      whoAmI: {
        title: "Qui suis-je ?",
        subtitle: "Devine le joueur mystère des {{team}} grâce à son parcours",
        chooseDifficulty: "Choisir la difficulté",
        easy: "Facile",
        hard: "Difficile",
        inputPlaceholder: "Tapez un nom de joueur…",
        success: "Brillant ! Tu as trouvé ! 🏀",
        nextBtn: "Joueur suivant",
        attemptsLabel: "Essais : {{count}}",
        empty: "Aucune donnée de joueur disponible pour cette équipe pour le moment.",
        undrafted: "Non drafté",
        columns: {
          player: "Joueur",
          position: "Poste",
          height: "Taille",
          country: "Pays",
          college: "Université",
          draft: "Draft",
          ppg: "PPG",
          awards: "Récompenses"
        },
        hint: {
          careerTab: "Parcours",
          accoladesTab: "Trophées & Titres",
          photoTab: "Photo Floutée",
          careerTitle: "Parcours Complet",
          accoladesTitle: "Titres & Récompenses",
          photoTitle: "Photo Floutée du Joueur",
          unlocked: "Débloqué",
          unlocksAt: "En {{count}} essais",
          lockedTabMsg: "Se débloque après {{count}} erreurs !",
          noAwards: "Aucune récompense majeure enregistrée"
        },
        stintYearsLabel: "Période {{team}}",
        giveUpBtn: "Abandonner",
        gaveUpMsg: "Tu as abandonné ! Le joueur mystère était {{name}}"
      }
    },
    teamsPage: {
      eyebrow: "30 équipes NBA",
      title: "Choisis ton équipe",
      subtitle: "Choisis une équipe NBA et devine le joueur mystère grâce à son parcours.",
      searchPlaceholder: "Rechercher une équipe…",
      loading: "Chargement des équipes…",
      loadError: "Impossible de charger les équipes. Merci de rafraîchir.",
      noResults: "Aucune équipe ne correspond à ta recherche.",
      resultCount: "{{count}} équipes",
      clearSearch: "Effacer la recherche"
    },
    leaderboard: { title: "Classement", tabTimeAttack: "Contre-la-montre", tabOnline: "Matchs 1v1", timeframeAll: "Général", timeframeWeekly: "Cette Semaine", noData: "Pas encore de scores. Joue une partie !", playToGetPlaced: "Joue une partie pour apparaître sur la liste ! 🚀", beatTopScore: "Marque {score} points pour être en tête du classement ! 🏆", rank: "#", player: "Joueur", score: "Score", date: "Date" },
    matchmaking: { searching: "Recherche d'un adversaire..." },
    connection: { disconnected: "Déconnecté. Reconnexion...", error: "Erreur de connexion. Nouvelle tentative...", reconnecting: "Reconnexion..." },
    tutorial: { title: "Comment jouer", step1Title: "Deux équipes sont affichées", step1Desc: "Regarde les deux équipes NBA affichées à l'écran.", step2Title: "Trouve un joueur", step2Desc: "Tape le nom d'un joueur NBA qui a joué pour les DEUX équipes.", step3Title: "Marque des points", step3Desc: "Les bonnes réponses rapportent des points (et du temps bonus en mode Contre-la-montre). Les mauvaises réponses coûtent cher !", step4Title: "Défie les autres", step4Desc: "Joue en 1v1 contre des amis ou des adversaires aléatoires, partage tes scores et grimpe dans le classement !", gotItBtn: "Compris !" },
    hero: {
      title: "Peux-tu trouver le <span>joueur</span> qui a joué dans les deux équipes ?",
      subtitle: "Choisis un mode, trouve le joueur qui a joué dans les deux équipes et teste ta mémoire."
    },
    modes: {
      offline: { title: "Contre-la-montre", desc: "Combien de connexions peux-tu trouver en 60 secondes ?" },
      quick: { title: "1v1 Match Rapide", desc: "Sois mis en relation instantanément avec un adversaire aléatoire." },
      lobby: { title: "Rejoindre un Lobby", desc: "Crée une salle ou rejoins celle d'un ami." },
      teamHub: { title: "Espace Fans par Équipe", desc: "Tu crois connaître ton équipe ? Prouve-le." }
    },
    common: { play: "JOUER", enter: "ENTRER" },
    lobby: {
      tabJoin: "Lobbies Ouverts", tabCreate: "Créer une Salle", defaultRoomName: "Salle",
      roomFromName: "Salle de {{name}}",
      roomCodePlaceholder: "Code de Salle (ex : AB3X9)", passwordOptionalPlaceholder: "Mot de passe (le cas échéant)",
      joinWithCodeBtn: "Rejoindre avec un Code", roomNamePlaceholder: "Nom de la salle (facultatif)",
      max2: "2 Joueurs (1v1)", max3: "3 Joueurs (1v1v1)", max4: "4 Joueurs (1v1v1v1)", bo1: "Match Unique (BO1)", bo3: "Meilleur des 3", bo5: "Meilleur des 5", bo7: "Meilleur des 7 (Défaut)",
      privateCheckbox: "Salle privée (protégée par mot de passe)", passwordPlaceholder: "Mot de passe",
      createRoomBtn: "Créer une Salle", waitingTitle: "En Attente d'un Adversaire",
      sendCodeHint: "Envoie ce code à ton ami !", startMatchBtn: "Démarrer la Partie",
      cancelRoomBtn: "Annuler la Salle", quitRoomBtn: "Quitter la Salle", playersCount: "{{count}} / {{max}} joueurs",
      noOpenRooms: "Aucune salle ouverte. Crée-en une !",
      roomListItem: "{{name}} ({{count}}/{{max}}) — Code : {{code}}",
      hostClosedAlert: "L'hôte a fermé la salle."
    },
    game: {
      scoreLabel: "Score", streakLabel: "Série", foundLabel: "Trouvés", timeLabel: "Temps", scoreLabelOnline: "Score (Toi - Adv.)", youTag: "Toi", opponentTag: "Adversaire", soundOn: "Activer le son", soundOff: "Couper le son",
      teamALogoAlt: "Logo de l'équipe A", teamBLogoAlt: "Logo de l'équipe B",
      teamsLinkBadge: "CONNEXION",
      opponentLabel: "Adversaire : {{name}}",
      skipTeamBtn: "🔄 Passer l'Équipe", swapTeamsBtn: "Passer la paire ({{count}} restants)",
      inputPlaceholder: "Tape le nom du joueur...",
      opponentFoundPreparing: "Adversaire trouvé ! Préparation du match...",
      startingIn: "Ça commence dans : {{count}}", goType: "Tape maintenant !",
      youWon: "Pile à temps, le point est pour toi ! 🎉",
      opponentWon: "Ton adversaire a tapé en premier ! 😔",
      wrongAnswer: "Mauvais joueur, ou il n'a pas joué dans les deux équipes ! ❌",
      opponentFled: "Ton adversaire a fui la partie ! Match annulé.",
      opponentLeftWon: "L'adversaire a quitté le match, tu gagnes ! 🏆",
      leaveConfirm: "Es-tu sûr de vouloir quitter le match ? Ton adversaire gagnera automatiquement.",
      skipWaitingOpponent: "En attente de l'adversaire...",
      skipRequested: "✅ L'Adversaire Veut Passer - Accepter",
      correct: "Correct ! +5 secondes 🎉", correctEasy: "Correct ! +1 Pt • +3s 🟢", correctMedium: "Bien joué ! +2 Pts • +5s 🟡", correctHard: "LÉGENDE ! 🔥 +3 Pts • +8s", wrongRunOver: "Faux ! Run terminé ❌", wrongTimePenalty: "Faux ! -{{seconds}} secondes ❌", timeUp: "Temps écoulé !", seriesWon: "Tu as gagné la série ! 🏆", seriesLost: "Tu as perdu la série 😔",
      dataError: "Erreur : les données d'équipes (data/teams.json) ne sont pas encore chargées ou le fichier est introuvable ! Vérifie le serveur/les chemins de fichiers.",
      wrongAnswerAttempts: "Faux ! Il reste {{left}} tentative(s) ❌",
      outOfGuessesMessage: "Plus de tentatives. En attente de ton adversaire...",
      roundSkippedMessage: "Les deux joueurs n'ont plus de tentatives — manche passée, aucun point attribué.",
      bubbleYourGuess: "Ta proposition : {{name}}",
      bubbleOpponentGuess: "Proposition de l'adversaire : {{name}}",
      bubbleYourGuessed: "Ta proposition : {{name}}",
      bubbleOpponentGuessed: "Proposition de l'adversaire : {{name}}",
      bubbleYourNoGuesses: "Tu n'as plus de tentatives",
      bubbleOpponentNoGuesses: "Ton adversaire n'a plus de tentatives",
      bubbleYourSkipRequest: "Tu as demande de passer cette manche",
      bubbleOpponentSkipRequest: "Ton adversaire veut passer cette manche"
    },
    gameover: {
      titleFirstRound: "Tu as trébuché au premier tour 😅", titleDefault: "Run Terminé 🏁", timeAttackTitle: "Temps Écoulé 🏁",
      timeAttackKicker: "SCORE FINAL", finalScoreLabel: "Joueurs trouvés :", shareBtn: "📤 Partager ton Run", restartBtn: "Rejouer"
    },
    onlineGameover: {
      titleWon: "Tu as gagné la série ! 🏆",
      titleLost: "Tu as perdu la série 😔",
      yourGuesses: "Tes bonnes réponses",
      opponentGuesses: "Bonnes réponses de l'adversaire",
      noGuesses: "Aucune bonne réponse",
      guessItem: "{{name}} — {{teamA}} - {{teamB}}",
      shareBtn: "📤 Partager le match",
      backToMenuBtn: "Retour au menu"
    },
    share: {
      logo: "🏀 NBA CONNEXION", champion: "SÉRIE", label: "BONNES RÉPONSES D'AFFILÉE", timeAttackChampion: "CONTRE-LA-MONTRE", timeAttackLabel: "JOUEURS TROUVÉS",
      actionsLabel: "PARTAGER", downloadBtn: "📥 Télécharger / Partager l'Image", preparing: "Préparation...",
      copyTextBtn: "Copier le Texte", copied: "Copié ! ✅",
      copyFailed: "Impossible de copier, tu peux sélectionner le texte manuellement.",
      copyLink: "Copier le Lien", linkCopied: "Lien copié ! ✅", closeBtn: "Fermer", linkError: "Impossible de créer le lien, réessaie.",
      text: "J'ai {{streak}} bonnes réponses d'affilée sur NBA Connexion ! Peux-tu me battre ? 🏀",
      timeAttackText: "J'ai trouvé {{score}} joueurs en contre-la-montre sur NBA Connexion ! Peux-tu me battre ? 🏀",
      matchChampion: "RÉSULTAT DU MATCH",
      matchLabel: "SCORE FINAL DE LA SÉRIE",
      matchTextWin: "J'ai gagné la série {{score}} sur NBA Connexion ! 🏆🏀 Peux-tu me battre ?",
      matchTextLose: "J'ai perdu la série {{score}} sur NBA Connexion 😤🏀 Tu peux faire mieux ?",
      taunts: [
        "Tu crois pouvoir me battre ? 😏",
        "Pas facile à battre, essaie voir !",
        "Défie tes amis 👇",
        "Ta mémoire NBA est-elle à la hauteur ? Prouve-le !"
      ]
    },
    auth: {
      modalTitle: "Compte",
      panelTitle: "Compte",
      signedInAs: "Connecté en tant que",
      manageAccountBtn: "Connexion / Inscription",
      signOutBtn: "Se déconnecter",
      signInTab: "Connexion",
      signUpTab: "Inscription",
      signInBtn: "Se connecter",
      signUpBtn: "Créer un compte", orDivider: "ou",
      googleBtn: "Continuer avec Google",
      emailPlaceholder: "E-mail",
      passwordPlaceholder: "Mot de passe",
      usernamePlaceholder: "Nom d'utilisateur",
      guestNameFallback: "Invité",
      userId: "User ID: #{{id}}",
      success: {
        signedIn: "Connexion réussie.",
        signedUp: "Compte créé avec succès."
      },
      errors: {
        generic: "Échec de l'authentification. Réessaie.",
        missingFields: "Merci de remplir tous les champs requis.",
        requiredForMode: "Connecte-toi pour utiliser ce mode.",
        emailInUse: "Cet e-mail est déjà utilisé.",
        usernameTaken: "Ce nom d'utilisateur est déjà pris.",
        invalidEmail: "Adresse e-mail invalide.",
        weakPassword: "Le mot de passe doit contenir au moins 6 caractères.",
        wrongPassword: "Mot de passe incorrect.",
        userNotFound: "Aucun utilisateur trouvé avec cet e-mail.",
        popupClosed: "La fenêtre Google a été fermée."
      }
    },
    accountMenu: {
      howToPlay: "Comment jouer",
      myStats: "Historique des Parties",
      contactUs: "Nous contacter",
      getTheApp: "Télécharger l'app",
      mute: "🔊 Son",
      muted: "🔇 Muet"
    },
    errors: {
      ROOM_NOT_FOUND: "Salle introuvable. Vérifie le code.",
      CANNOT_JOIN_OWN_ROOM: "Tu ne peux pas rejoindre ta propre salle, attends un autre joueur.",
      ROOM_NOT_WAITING: "Cette salle est pleine ou la partie a déjà commencé.",
      WRONG_PASSWORD: "Mot de passe incorrect.",
      ROOM_FULL: "Salle pleine."
    }
  }
};

let currentLang = DEFAULT_LANG;

function detectLang() {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  if (saved && SUPPORTED_LANGS.includes(saved)) return saved;

  const browserLangs = navigator.languages || [navigator.language || navigator.userLanguage];
  for (const bl of browserLangs) {
    if (!bl) continue;
    const short = bl.slice(0, 2).toLowerCase();
    if (SUPPORTED_LANGS.includes(short)) return short;
  }
  return DEFAULT_LANG;
}

function i18nTranslate(key, vars) {
  const parts = key.split(".");
  let node = translations[currentLang];
  for (const p of parts) node = node && node[p];

  if (node === undefined) {
    node = translations[DEFAULT_LANG];
    for (const p of parts) node = node && node[p];
  }
  if (typeof node !== "string") return node ?? key;
  if (!vars) return node;
  return node.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{{${k}}}`));
}

// Expose as window.t explicitly and defensively — some third-party UMD
// bundles (e.g. Fuse.js) leak an internal helper named `t` onto the
// global scope and can overwrite a plain `window.t = ...` assignment
// depending on load order. Guard against redefinition errors instead
// of assuming the property is configurable.
try {
  Object.defineProperty(window, "t", {
    configurable: true,
    enumerable: true,
    get() { return i18nTranslate; }
  });
} catch (err) {
  // Property already exists and is non-configurable (e.g. stale cached
  // script still holding the old global). Fall back to a plain
  // assignment so translations keep working even if the hardening
  // can't be applied this time.
  window.t = i18nTranslate;
}

function i18nGetTaunts() {
  return (translations[currentLang].share && translations[currentLang].share.taunts)
    || translations[DEFAULT_LANG].share.taunts;
}

function i18nGetLang() {
  return currentLang;
}

function applyStaticTranslations() {
  document.documentElement.lang = currentLang;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.innerHTML = t(el.getAttribute("data-i18n"));
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.getAttribute("data-i18n-placeholder"));
  });

  document.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    el.alt = t(el.getAttribute("data-i18n-alt"));
  });

  const langCode = document.getElementById("lang-toggle-code");
  if (langCode) langCode.textContent = currentLang.toUpperCase();
}

function i18nSetLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  currentLang = lang;
  localStorage.setItem(LANG_STORAGE_KEY, lang);
  applyStaticTranslations();
  document.dispatchEvent(new CustomEvent("langchange", { detail: { lang } }));
}

function setupLangSwitcher() {
  const btn = document.getElementById("lang-toggle-btn");
  const dropdown = document.getElementById("lang-dropdown");
  if (!btn || !dropdown) return;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown.classList.toggle("active");
  });

  dropdown.querySelectorAll(".lang-option").forEach((opt) => {
    opt.addEventListener("click", () => {
      i18nSetLang(opt.getAttribute("data-lang"));
      dropdown.classList.remove("active");
    });
  });

  document.addEventListener("click", () => dropdown.classList.remove("active"));
}

// Sayfa yüklendiğinde çalıştır (script.js'ten önce, body sonunda olduğu için DOM zaten hazır)
currentLang = detectLang();
applyStaticTranslations();
setupLangSwitcher();