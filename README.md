# YKS 2027 Ajandası

Sınav gününe (TYT 19 Haziran 2027, AYT 20 Haziran 2027) kadar günlük çalışma programı, deneme net takibi ve kişisel analiz sitesi.

## Neler var

- **Ajanda AI (sağ alttaki sohbet balonu):** Öğrenci hedefini yazar (ne, ne zamana kadar, günde kaç saat). Asistan kişisel programı kurar, her derse katalogdaki hocalardan birini önerir ve doğrudan ajandaya ekler. Sonradan "haftaya 2 deneme ekle", "programımı hafiflet" gibi isteklerle düzenlenir. Claude API (`claude-opus-5-5`) kullanır; reddedilen isteklerde sunucu tarafı yedek model (`fallbacks: "default"`) açıktır.
- **Video önerileri:** `public/js/catalog.js` içindeki hoca kataloğu. Oynatma listesi bilinen hocalar (Eyüp Boncuk, Kenan Kara, Özcan Aykın, Görkem Şahin, Dr. Biyoloji, Aker Kartal) için konunun tam videosuna, diğerleri için YouTube aramasına bağlanır; yapay zekâ bağlantı uydurmaz.
- **Boş başlangıç:** Her yeni kullanıcı boş ajandayla başlar. İsterse tek tıkla hazır “YKS 2027 Sayısal Derece Programı”nı yükler.
- **Canlı geri sayım:** TYT’ye (19 Haziran 2027, 10:15) gün, saat, dakika ve saniye olarak.
- **Gündüz ve gece modu**, sağ üstte fotoğraflı profil menüsü, detaylı profil (okul, sınıf, alan, şehir, hedefler, çalışma düzeni).
- **Üyelik:** Kayıt → e-postaya 6 haneli doğrulama kodu → kullanıcı adı + şifre ile giriş. Şifremi unuttum (e-posta kodu ile sıfırlama), şifre değiştirme.
- **Program (201 gün):**
  - *Konu Kampı* (2 Ara – 28 Şub): Gönderdiğin 9 oynatma listesindeki 897 ders günlere dağıtıldı. TYT Fizik ve TYT Sosyal kitaptan.
  - *Pekiştirme* (1 Mar – 30 Nis): Her gün TYT Mat + AYT Mat + Geometri + 2 AYT Fen + TYT Fen + Türkçe + Sosyal konu tekrarı. Hafta içi her akşam branş denemesi. Cumartesi TYT, pazar AYT genel deneme.
  - *Deneme Kampı* (1 May – 12 Haz): Haftada 4 genel deneme (Salı ve Cumartesi TYT, Çarşamba ve Pazar AYT), Pazartesi ve Perşembe branş günü, Cuma zayıf konu günü. Zayıf konular Profilim sayfasındaki listeden gelir.
  - *Son Hafta* (13–18 Haz): İki son prova, hafif tekrar, uyku düzeni, sınav hazırlığı.
- **Devretme:** Gece yarısı ya da “Günü kapat” ile bitmeyen görevler sonraki günlere dağıtılır. Videolar günde en fazla 75 dk (pazar 180 dk) ek yük olacak şekilde yayılır. Soru açığı bir kez devreder.
- **Soru sayacı:** Soru görevlerinin yanındaki kutuya çözdüğün sayıyı yazınca günün toplamı anında güncellenir. Hedefe ulaşınca görev kendiliğinden işaretlenir.
- **Görünümler:** Günlük, haftalık, aylık.
- **Denemeler:** Ayrı TYT ve AYT sayfaları. Doğru ve yanlış girilir, net otomatik hesaplanır. Toplam ve bölüm grafikleri, hedef çizgisi ve hata türü analizi var.
- **Profilim:** Ad, soyad, e-posta, hedef üniversite ve bölüm, hedef sıralama ve netler, otomatik kişisel analiz, zayıf konular, güçlü yönler, haftalık günlük, motivasyon sözleri, program ayarları.

## Çalıştırma (kendi bilgisayarında)

Gereken tek şey Node.js 22.13 veya üstü. Ek paket kurulmaz.

```powershell
cd "C:\Users\belin\OneDrive\Desktop\yks27\site"
node server.js
```

Sonra tarayıcıda http://localhost:3000 adresini aç.

## Ayarlar (ortam değişkenleri)

Hiçbir şey ayarlanmazsa site yerelde çalışır: veriler `data/yks.db` dosyasında tutulur, doğrulama kodları sunucu penceresine yazılır. Değişkenlerin tam listesi `.env.example` dosyasında.

| Değişken | Ne işe yarar |
|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Verileri Turso bulut veritabanında tutar (Render için gerekli). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | **Önerilen e-posta yöntemi.** Site sahibinin Gmail hesabı Google OAuth ile bağlanır (`/admin/eposta`); doğrulama kodları Gmail API ile o hesaptan gider. HTTPS kullandığı için Render'da da çalışır. |
| `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` | Yerelde bağlanan Gmail hesabını canlıya taşır. Değerleri `node scripts/gmail-token.js` verir. Gizli tutulmalı. |
| `NODE_ENV=production` | Canlı mod: doğrulama kodları hiçbir zaman loglara yazılmaz; e-posta ayarı yoksa kayıt güvenli bir hatayla durur. `render.yaml` bunu ayarlar. |
| `ADMIN_USERNAMES` | İsteğe bağlı. Canlı sitede `/admin/eposta` sayfasını bu kullanıcı adlarına açar. Tanımlanmazsa sayfa canlıda tamamen kapalıdır (önerilen). |
| `MAIL_FROM` | E-postalarda görünen gönderen adı, ör. `YKS 2027 Ajandası <adres@gmail.com>`. |
| `BREVO_API_KEY` | Alternatif: Brevo ile gönderim. |
| `SMTP_*` | Gmail uygulama şifresiyle gönderim. Yalnızca kendi bilgisayarında çalışır; Render ve Railway SMTP portlarını engeller. |
| `ANTHROPIC_API_KEY` | Ajanda AI sohbetini açar. console.anthropic.com’dan alınır, kullanım kadar ücretlidir. Yoksa sohbet balonu “henüz ayarlanmadı” der, site geri kalanıyla çalışır. |
| `AI_MODEL`, `AI_DAILY_LIMIT` | İsteğe bağlı: model (varsayılan `claude-opus-5-5`) ve kullanıcı başına günlük mesaj sınırı (varsayılan 40). |
| `COOKIE_SECURE=1`, `TRUST_PROXY=1` | HTTPS arkasında yayınlanınca (Render bunları `render.yaml` ile ayarlar). |

## Doğrulama e-postaları: Gmail + Google OAuth

1. [Google Cloud](https://console.cloud.google.com/projectcreate)'da bir proje aç ve **Gmail API**'yi etkinleştir.
2. **Google Auth Platform** (OAuth izin ekranı): uygulama adı ve destek e-postası ver, kitle **Harici**. Sonra uygulamayı **Yayınla** (In production). Yayınlanmazsa bağlantı 7 günde sona erer.
3. **İstemciler → İstemci oluştur:** tür **Web uygulaması**. Yetkili yönlendirme URI'lerine şunları ekle:
   - `http://localhost:3000/oauth/google/callback`
   - `https://<render-adresin>.onrender.com/oauth/google/callback` (yayına alınca)
4. Çıkan istemci kimliğini ve gizli anahtarı `.env` dosyasına `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` olarak yaz; sunucuyu yeniden başlat.
5. `http://localhost:3000/admin/eposta` → **Google ile bağlan** → Gmail hesabını seç → "e-posta gönder" iznini onayla. Uygulama Google tarafından doğrulanmadığı için uyarı çıkarsa **Gelişmiş → (uygulama adı) sayfasına git** de.
6. Yeni bir kullanıcıyla kayıt olup kodun e-postaya geldiğini kontrol et. Artık her yeni üyenin kodu e-postasına gider.

Gmail kişisel hesaplarda günde yaklaşık 500 e-posta gönderebilir.

## İnternette yayınlama: Render (ücretsiz) + Turso

1. **Turso:** turso.tech → hesap aç → yeni veritabanı (bölge: Frankfurt) → veritabanı sayfasından **URL** (`libsql://...`) ve **token** al.
2. **GitHub:** Bu klasörü özel (private) bir depoya gönder. `.env` ve `data/` gönderilmez.
3. **Anthropic:** console.anthropic.com → hesap aç → kredi yükle → *API Keys* bölümünden anahtar oluştur (`sk-ant-` ile başlar).
4. **Gmail değerleri:** Proje klasöründe `node scripts/gmail-token.js` çalıştır. Çıkan `GMAIL_REFRESH_TOKEN` ve `GMAIL_SENDER` değerlerini not et (gizli).
5. **Render:** render.com → GitHub ile giriş → *New → Blueprint* → depoyu seç. `render.yaml` hazır; senden şunları ister: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` ve `ANTHROPIC_API_KEY`.
6. Kurulum bitince site `https://yks27-ajanda.onrender.com` gibi bir adreste açılır ve doğrulama kodları ilk andan itibaren e-postayla gider. Yönetici sayfası canlıda kapalı kalır.
7. **Google uygulamasını yayınla:** Google Auth Platform → Branding'e sitenin adresini ve `/gizlilik.html` sayfasını yaz, Audience'tan **Publish app** de. Sonra yerelde Gmail'i bir kez daha bağla ve 4. adımdaki değerleri Render'da güncelle (test modundaki bağlantı 7 günde sona erer).

Ücretsiz Render servisi 15 dakika kullanılmayınca uyur. Uykudan sonraki ilk açılış yaklaşık 1 dakika sürer, sonra normal hızda çalışır. Veriler Turso'da durduğu için uyku ya da yeniden yükleme veri kaybettirmez.

## Yedek

- **Turso kullanıyorsan:** Turso panelinden veritabanının dökümünü alabilirsin.
- **Yerelde çalışıyorsan:** `data/yks.db` dosyasını kopyalaman yeterli. Sunucu çalışırken kopyalayacaksan `-wal` ve `-shm` dosyalarını da al.

## Kontrol

```powershell
node scripts/check-plan.js
```

Bu komut programı üretir ve özetini yazar: evreler, günlük hedefler, deneme sayıları ve dağıtılan video sayısı.
