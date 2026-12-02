# Kaynak denetimi

Karşılaştırma tabanı Git'teki son eski uygulama sürümü `ae6490c`. Aktif kaynak ağacı, bağımlılık bildirimleri, yayın iş akışları ve statik girdiler karşılaştırıldı.

| Alan | İnceleme sonucu |
| --- | --- |
| Tarayıcı | Ana ekran, takım dizini, takım bulmacası, 1v1 ve Time Rush `app/src/` içinde React/TypeScript ile yazıldı. Eski statik takım sayfaları ve JS/CSS dosyaları yeni derlemede yer almıyor. |
| Sunucu | `server/server.js` ve `server/src/` yeni API ve oyun protokollerini kullanıyor. Önceki Express yönlendirmeleri ve Socket.IO olayları bu uygulamaya dahil değil. |
| İçerik | Basketbol oyuncu verisi, takım adları ve takım URL'leri korundu. Hukuki metinler içerik olarak korundu. Site haritası artık takım kataloğundan üretiliyor. |
| Yayın | Firebase proje kimliği, mevcut GitHub yayın hedefleri ve Render hizmeti altyapı olarak korundu. Eski Firestore kural dosyası depodan çıkarıldı. Canlı kurallara ve kullanıcı kayıtlarına dokunulmadı. |
| Geçiş | Eski service worker önbellekten eski sayfalar döndürebiliyordu. Yeni uygulama oyun ekranlarını tek sayfa içinde açıyor. Eski önbellek kaldırılıyor ve eski takım dizini adresleri güncel rotaya yönlendiriliyor. |

Eski kaynaklar Git geçmişinden incelenebilir. Yeni uygulamanın çalışması için gereken veri girdileri ve komutlar README'de yer alıyor.
