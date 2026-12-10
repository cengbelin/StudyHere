<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/studyhere-logo-dark.svg">
    <img src="docs/logo/studyhere-logo.svg" alt="StudyHere" width="380">
  </picture>
</h1>

<p align="center"><b>LGS · YKS · YDS · ALES · KPSS</b> için kareli çalışma ajandası</p>

Study**Here**: kareli kâğıt hissi veren, mavi-beyaz-siyah bir çalışma ajandası. **LGS, YKS, YDS, ALES ve KPSS**’ye hazırlananlar için: kayıt olurken hangi sınava hazırlandığı sorulur, program ve geri sayım o sınava göre kurulur. Maskotu **Pini** (damla) logoda, programda o anki maddenin önünde ve yapay zekâ asistanı olarak durur.

## Neler var

- **Menü:** Solda alt alta durur; üst şeritteki **Menü** butonuyla açılıp kapanır (menüdeki × da kapatır). Geniş ekranda açık/kapalı tercihi hatırlanır; telefonda içeriğin üstüne açılır. Sırası: Günlük program, Haftalık program, Aylık program, Deneme analizleri, Hata defterim, Kaynaklarım, Odaklanma, Çalışma odası, Online Ders, StudyHere+.
- **Sınav ve geri sayım:** Hazırlanılan sınava kalan süre yalnızca menüde görünür (gün, saat, dakika, saniye). Sayaç bilerek tek yerde tutulur: her sayfada sayaç görmek kullanıcıyı tedirgin ediyordu; gün sayfası, odak, profil ve giriş ekranında sayaç yoktur. Sınav “Profilim”den değiştirilebilir; oturum tarihleri “Program ayarları”ndan seçilir. Tarihler `public/js/plan.js` içindeki `EXAMS` listesindedir; ÖSYM/MEB takvimi değişirse oradan güncellenir.

- **Ajanda:** Günlük, haftalık ve aylık görünüm. Haftalık görünümde günlerin altında çalışılan konular yazar (ör. Pazartesi: Sözcükte Anlam, Trigonometri, Basit Makineler) ve haftanın tüm konuları programın altında listelenir.
- **Saat ve mola düzeni:** Gün sayfasındaki “Saatleri düzenle” ile blok saatleri, mola saatleri ve mola adları değiştirilir. Değişiklik yalnızca o güne, haftanın o gününe ya da her güne uygulanabilir; yeni mola eklenebilir.
- **Kaynaklarım**
  - *Kitaplığım:* Kitaplar ders ders rafa dizilir. “+ Kitap ekle” ile adı yazılan kitabın kapağını ve konu listesini yapay zekâ bulur (Google Books + web araması). “Programa ekle” ile kitabın konuları seçilen günlere dağıtılır: “Trigonometri (1/2) — 345 AYT Matematik: konu özetini oku, testleri çöz”. Günlük soru görevlerine de kitabın adı yazılır.
  - *Videolarım:* YouTube video ya da oynatma listesi bağlantısı yapıştırılır; videolar okunur, yapay zekâ ders ve konulara ayırır, günde kaç video izleneceğini önerir. Programdaki videolar site içinde açılır, “İzledim” ile işaretlenir.
  - *Hazır programlar:* Hazırlanılan sınava göre listelenir: YKS (Sayısal, Eşit Ağırlık, Sözel, Dil), LGS, YDS, ALES ve KPSS GY-GK için basit günlük programlar. YKS için ayrıca video listeli yoğun “Sayısal Derece Programı”. Yeni hesapta sınava uygun program kendiliğinden kurulur.
- **Odak:** Saat, zamanlayıcı (25+5, 50+10, 90+15 ya da özel) ve kronometre. Saat stili seçilebilir: rakamları dönen kartlarla gösteren **flip saat** (varsayılan), halka ya da dijital; 6 renk (gece, sarı, mavi, beyaz, yeşil, turuncu). Seçim tarayıcıda kullanıcıya göre saklanır. Dönen sözler (↻ ile yenisi), ekranın altında saate göre programdaki o anki madde ve seçilen görev, tam ekran, ekranın kapanmasını önleme, odak süresi kaydı.
- **Çalışma odası:** Ders ve konu seçilir, aynı konuyu çalışan en fazla 4 kişiyle aynı odaya eşleşilir. Sohbet, fotoğraflı soru paylaşma, soruyu yanıtlama ve “çözüldü” işaretleme, uygunsuz mesajı bildirme.
- **Online Ders:** Öğretmen–öğrenci sistemi. Öğretmen grup kurar, öğrencileri kullanıcı adıyla ekler, ders planlar (tek ya da haftalık tekrar) ve Google Meet’i açıp toplantı bağlantısını gruba ya da derse yapıştırır; öğrenci “Derslerim”de yaklaşan dersleri ve “Derse katıl” düğmesini görür. Öğretmen profillerinde bilgiler, öğrenci, grup ve verilen ders sayısı görünür; öğrenci profilden özel ders ister, öğretmen kabul edince öğrenciyle özel bir grup açılır. Öğretmen rolü yönetim panelinden verilir. Meet toplantısını öğretmen kendi Google hesabıyla açar (site Google’a bağlanmaz).
- **StudyHere+:** Ücretsiz destek paketi (ajanda, kitaplık, hazır programlar, deneme analizleri; her şey kullanıcının kontrolünde) ve 3 paket: Uzman Danışman, Derece Öğrencisi, Yapay Zekâ Asistanı. Paket onaylanınca koç öğrencinin hesabını açıp programını uzaktan düzenler. Danışman ve derece öğrencisi hesaplarının kendi profil sayfası ve “Öğrencilerim” sayfası vardır. Aylık/yıllık abonelik seçilir; tahmini tarife (KDV dahil, yıllık = 10 ay): Uzman Danışman 2.499 ₺/ay, Derece Öğrencisi 1.499 ₺/ay, Yapay Zekâ 299 ₺/ay. Fiyatlar şimdilik temsilîdir, ödeme alınmaz; seçilen dönem başvuruyla kaydedilir. Fiyatlar `public/js/plus.js` içindeki `PKG` tanımındadır.
- **Yönetim paneli:** Paket başvurularını onaylama, rol verme (öğretmen / danışman / derece öğrencisi), doğrudan paket tanımlama, öğrenciyi koça atama, çalışma odası bildirimleri, yönetici şifresi. Yönetici hesabında yalnızca bu panel görünür. Ödeme sistemi henüz bağlı değil; ödeme alındıktan sonra başvuru panelden onaylanır.
- **Pini (yapay zekâ asistanı):** Sağ alttaki Pini balonundan konuşulur; hazırlanılan sınava göre programı kurar ve değiştirir.
- **Hata defterim:** Yanlış yapılan sorunun fotoğrafı (dosya seç, sürükle-bırak ya da Ctrl+V ile ekran görüntüsü) kareli bir deftere bantla yapıştırılmış gibi durur. Ders, konu ve kaynak; “neden yanlış yaptım” (bilgi eksikliği, işlem hatası, dikkat, süre, soruyu anlayamama, çeldirici) ve açıklaması kırmızı kalemle; notlar renkli post-itler olarak yanında görünür. Derse ve duruma göre süzme (tekrar edilecek / öğrendim), defter içinde arama, fotoğrafı büyütme. Sorular `mistakes` tablosunda tutulur; fotoğraflar `/api/mistakes/:id/image` adresinden yalnızca sahibine gösterilir.
- **Arama:** Üst şeritte “Video kaynağı ara” çubuğu (telefonda büyüteç simgesi). Video kaynak araması sonraki adımda bağlanacak; şimdilik arama sayfası bunu “yakında” olarak gösterir.
- **Deneme analizleri:** Sınava göre TYT/AYT, LGS, YDS, ALES ya da KPSS sayfası; net hesabı (YKS/ALES/KPSS 4 yanlış 1 doğruyu, LGS 3 yanlış 1 doğruyu götürür, YDS’de götürmez), grafikler, hata türü analizi.
- **Profilim:** Kişisel bilgiler, hedefler, bu haftanın özeti (soru, görev, odak, seri), paket ve koç kartı, hazırlanılan sınav ve tarihi, günün sözü (sözleri site seçer), haftalık günlük, tema.
- **Temalar:** Gündüz modu ve Gece modu (güneş/ay simgeli düğme, mavi vurgulu). Odak zamanlayıcısında sarı vurgular.
- **Sözler:** Atasözleri, Atatürk, düşünürler (Yunus Emre, Konfüçyüs, Seneca, Kant…) ve bilim insanlarından (Öklid, Newton, Curie, Einstein, Feynman…) kaynağı belli sözler, yazarıyla birlikte gün sayfasının başında, profilde ve odak sayfasında döner (`public/js/plan.js` → `SAYINGS`).
- **Üyelik:** Kayıt → e-postaya 6 haneli doğrulama kodu → giriş. Şifremi unuttum, şifre değiştirme.

## Çalıştırma (kendi bilgisayarında)

Gereken tek şey Node.js 22.13 veya üstü. Ek paket kurulmaz.

```powershell
cd "C:\Users\belin\OneDrive\Desktop\yks27\site"
node server.js
```

Sonra tarayıcıda http://localhost:3000 adresini aç.

Yerel test hesapları: `npm run seed:demo` örnek verili bir öğrenci hesabı açar (giriş bilgileri `data/DEMO-HESAP.txt`), `npm run seed:admin` yalnızca Yönetim paneli olan bir yönetici hesabı açar (giriş bilgileri `data/YONETICI-HESAP.txt`), `npm run seed:teacher` örnek grubu ve dersleri olan bir öğretmen hesabı açar (giriş bilgileri `data/OGRETMEN-HESAP.txt`; demo hesabı gruba öğrenci olarak eklenir). Hepsi yalnızca bu bilgisayardaki veritabanındadır; betikler her çalıştığında şifreyi yeniler.

## Ayarlar (ortam değişkenleri)

Hiçbir şey ayarlanmazsa site yerelde çalışır: veriler `data/yks.db` dosyasında tutulur, doğrulama kodları sunucu penceresine yazılır. Değişkenlerin tam listesi `.env.example` dosyasında.

| Değişken | Ne işe yarar |
|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Verileri Turso bulut veritabanında tutar (Render için gerekli). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | **Önerilen e-posta yöntemi.** Site sahibinin Gmail hesabı Google OAuth ile bağlanır (`/admin/eposta`); doğrulama kodları Gmail API ile o hesaptan gider. HTTPS kullandığı için Render'da da çalışır. |
| `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER` | Yerelde bağlanan Gmail hesabını canlıya taşır. Değerleri `node scripts/gmail-token.js` verir. Gizli tutulmalı. |
| `NODE_ENV=production` | Canlı mod: doğrulama kodları hiçbir zaman loglara yazılmaz; e-posta ayarı yoksa kayıt güvenli bir hatayla durur. `render.yaml` bunu ayarlar. |
| `ADMIN_USERNAMES` | Canlı sitede yönetim panelini (paket onayları, roller, bildirimler) ve `/admin/eposta` sayfasını bu kullanıcı adlarına açar. Tanımlanmazsa canlıda kimse yönetici olmaz; paketleri onaylamak için kendi kullanıcı adını yaz. Yerelde yönetici hesabı `npm run seed:admin` ile açılır. |
| `MAIL_FROM` | E-postalarda görünen gönderen adı, ör. `StudyHere <adres@gmail.com>`. |
| `BREVO_API_KEY` | Alternatif: Brevo ile gönderim. |
| `SMTP_*` | Gmail uygulama şifresiyle gönderim. Yalnızca kendi bilgisayarında çalışır; Render ve Railway SMTP portlarını engeller. |
| `ANTHROPIC_API_KEY` | Pini sohbetini, kitap kapağı aramasını ve video analizini açar. Sohbet yalnızca Yapay Zekâ paketi olanlara (ve koçlara, yöneticilere) açıktır. console.anthropic.com’dan alınır, kullanım kadar ücretlidir. Yoksa sohbet balonu “henüz ayarlanmadı” der, site geri kalanıyla çalışır. |
| `YOUTUBE_API_KEY`, `GOOGLE_BOOKS_API_KEY` | İsteğe bağlı. YouTube anahtarı uzun oynatma listelerini eksiksiz okur; yoksa sayfanın ilk 100 videosu okunur. |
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
6. Kurulum bitince site `https://<servis-adın>.onrender.com` gibi bir adreste açılır ve doğrulama kodları ilk andan itibaren e-postayla gider. Yönetici sayfası canlıda kapalı kalır.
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

## Logo

Logo dosyaları `docs/logo/` klasöründedir: `studyhere-logo.svg` (açık zemin), `studyhere-logo-dark.svg` (koyu zemin) ve yalnızca maskot için `pini.svg`. Yazılar vektöre çevrildiği için yazı tipi kurulu olmayan yerlerde de aynı görünür. Sitedeki logo ise `public/js/app.js` içindeki `PINI` ve `LOGO` tanımlarından çizilir; maskot değişirse bu dosyalar da güncellenmelidir.
