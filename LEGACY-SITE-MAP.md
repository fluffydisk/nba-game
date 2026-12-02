# HoopKnowledge site haritası

## Sayfalar ve kullanıcı akışları

| Giriş | Akış | Kaynak |
| --- | --- | --- |
| `/` → Time Attack | 60 saniyelik tek kişilik oyun, takım çifti, oyuncu arama, seri ve bonus, sonuç ve paylaşım | `public/index.html`, `public/assets/js/game/time-attack.js` |
| `/` → 1v1 Quick Play | Eşleşme kuyruğu, iki oyunculu seri, tur atlama, sonuç | Ana ekran ve `server/multiplayer.js` |
| `/` → Lobby | Açık oda listesi, kodla giriş, şifreli oda, seri uzunluğu | Ana ekran ve `server/multiplayer.js` |
| `/` → Challenges | Günlük ve haftalık Crossover, yerel ilerleme, skoru gönderme ve sıralama | `public/assets/js/game/challenges.js`, `server/rankings.js` |
| `/` → Leaderboards | Time Attack ve Online için haftalık ve tüm zamanlar sıralaması | `public/assets/js/game/rankings.js`, `server/rankings.js` |
| `/` → Hesap ve Game History | Misafir, e-posta veya Google ile giriş, profil, istatistikler, geçmiş ve hesap silme | Firebase Auth, `public/assets/js/game/history.js`, `server/accounts.js` |
| `/` → Admin Panel | Yönetici yetkisiyle canlı bağlantı sayısı ve toplu etkinlik metrikleri | `public/assets/js/game/admin.js`, `server/firebase.js`, `server/analytics.js` |
| `/teams` | 30 NBA takımından ada veya kısaltmaya göre arama | `public/teams.html`, `public/assets/js/teams.js` |
| `/<takım-slug>` | Team Fan Hub, Easy veya All Players, kariyer ipuçları ve karşılaştırmalı tahmin | `public/team-hub.html`, `public/assets/js/team-hub.js`, `generate-team-pages.js` |
| `/impressum`, `/datenschutz` | Yasal bildirim ve gizlilik | `public/impressum.html`, `public/datenschutz.html` |
| `/share/:id`, `/share/:id/image.png` (API alan adı) | Paylaşım önizlemesi, PNG ve oyuna dönüş | `server/shares.js` |
| `/sitemap.xml`, `/robots.txt`, `/manifest.json`, `/sw.js` | İndeksleme, PWA kurulumu ve kaynak önbelleği | `public/` |

Ana ekrandaki sekmeler ve modlar aynı URL'de ekran değiştirir. Takım URL'leri `public/data/team-brand.json` içindeki slug'lardan üretilir. Üretilen 30 HTML dosyası takım başlığını ve sosyal paylaşım metadatasını içerir. Ortak takım sayfasını düzenledikten sonra `node generate-team-pages.js` çalıştırılır.

## Veri ve yayın bağlantıları

- Firebase Hosting, `firebase.json` üzerinden `public/` klasörünü ve uzantısız URL'leri sunar. GitHub Actions, `main` dalına gelen değişiklikleri canlı kanala taşır.
- Render, aynı deponun `server/` dizininde `node server.js` çalıştırır ve `main` dalına gelen değişiklikleri otomatik dağıtır. Oyun API'si ve Socket.IO için tarayıcı `api.hoopknowledge.com` adresini, oyuncu sorguları için mevcut Render adresini kullanır.
- `server/data/master-players.json` ana oyuncu kaynağıdır. Tarayıcı takım listesini ve renklerini statik dosyalardan, oyuncuları Render API'sinden arama veya takım sorgusuyla alır.
- Firebase Auth oturumu, Firestore kullanıcı kimliğini bağlar. Profil, müsabaka, skor, geçmiş, etkinlik ve yönetici erişiminin giriş noktaları API modüllerindedir. Firestore kuralları `firestore.rules` dosyasındadır.
- Eşleşmeler, odalar ve Who Am I oturumları süreç belleğindedir. Paylaşım kayıtları mevcut yerel dosya sözleşmesini kullanır. Render hizmetinde kalıcı disk görünmediği için paylaşım kayıtlarının yeni bir instance'a taşınması doğrulanmalıdır.

## Yeniden yazımın kapsamı

- Sunucu giriş dosyası HTTP ve Socket.IO kurulumuna indirildi. Oyuncu sorguları, hesaplar, sıralamalar, eşleşme, analitik ve paylaşım ayrı modüllerde. Mevcut istemci rotaları, Socket.IO olayları ve Firebase koleksiyonları korundu.
- Takım dizini yeniden yazıldı. Takım ve oyuncu erişimi, ses, sıralama, görevler, oyun geçmişi, paylaşım, yönetim paneli ve ortak sayfa kurulumu paylaşılan tarayıcı modüllerine taşındı. Gecikmeli bağış bildirimi ve kullanılmayan Fuse.js yükü kaldırıldı. Bağış bağlantısı hesap menüsünde duruyor.
- Time Attack motoru yeniden yazıldı. Çevrimiçi maç ve oturum akışları ile takım bulmacasının çekirdeği mevcut algoritmalarını kullanıyor. Bu akışların tam yeniden yazımı ve gerçek Firebase kullanıcılarıyla uçtan uca doğrulama henüz tamamlanmadı.
