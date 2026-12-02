# HoopKnowledge ürün ve kaynak analizi

## Eski uygulamanın envanteri

| Katman | İncelenen alan | Sonuç |
| --- | --- | --- |
| Tarayıcı | Ana HTML, CSS, oyun denetleyicisi, çeviriler, takım dizini ve takım bulmacası | Arayüz, DOM kimlikleri ve oyun durumu birbirine bağlı. Takım sayfaları aynı şablondan 30 kez üretiliyor. |
| Oyun sunucusu | Oyuncu kataloğu, oda ve eşleşme, skor ve paylaşım | Eşleşme süreç belleğinde. İstemci ile sunucu arasında birden fazla oyun ve skor sözleşmesi var. |
| Kimlik ve veri | Firebase Auth, Firestore, hesap, yönetim ve analitik | Üç çekirdek moda giriş için hesap gerekmez. Mevcut kayıtları değiştirmeden bağımsız oyun sürümü mümkün. |
| İçerik ve yayın | Takım slug'ları, oyuncu JSON'u, veri güncelleme betiği, Firebase Hosting ve Render | Takım URL'leri ve veri korunabilir. Mevcut yayın hattı yeni derlemeyi taşıyabilir. |
| Destek özellikleri | Günlük/haftalık görev, skor tabloları, paylaşım, kurulum, bildirim, ses, yasal sayfalar | İlk sürümün oyun döngüsünden bağımsız. Yasal rotalar korunur. |

## Çekirdek oyun sözleşmesi

- **Time Rush** 60 saniye, oynanabilir takım çiftleri, oyuncu arama, yanlışta 5 saniye ceza. Kolay/orta/zor doğru yanıt 1/2/3 puan ve 3/5/8 saniye verir. İki atlama hakkı ile başlanır ve art arda üç doğru ek atlama verir. Süre sona erince sonuç görünür.
- **1v1** Misafir hızlı eşleşme veya özel oda kodu. Varsayılan seri BO7, özel odalar BO1/3/5/7. Her turda oyuncu başına iki yanlış hakkı, ortak atlama ve ilk doğru yanıta puan. Sunucu turu ve skoru belirler. Bağlantısı kopan oyuncu maçı terk etmiş sayılır.
- **Takım modu** Takım seçimi, Easy/All kartları, kariyer ipucu ve karşılaştırmalı tahmin. İlk, üçüncü ve beşinci yanlışta kariyer yılı, ödül ve fotoğraf ipuçları açılır. Altı yanlış sonrasında cevap gösterilebilir. Takımın mevcut URL'si çalışır.

## Yeni uygulama sınırları

React/TypeScript yalnızca arayüz ve ağ durumunu yönetir. Node oyun modülleri katalog, zamanlı oyun, gizli oyuncu ve eşleşmeyi ayrı tutar. İlk sürümde oturumlar bellekte ve tek Render instance'ında çalışır. Dağıtım veya yeniden başlatma sırasında aktif oyunlar kapanır. Oyuncu verisindeki tarihsel doğruluk ayrı bir veri çalışmasıdır.

Eski uygulamadan taşınan girdiler takım/oyuncu verileri, slug'lar, yasal metinler ve yayın hedefleridir. Hesap, rütbe, geçmiş, görev, analitik ve paylaşım yeni uygulamanın kapsamı dışındadır. Canlı Firestore kayıtlarına ve kurallarına dokunulmaz. Eski kaynaklar Git geçmişinde kalır.
