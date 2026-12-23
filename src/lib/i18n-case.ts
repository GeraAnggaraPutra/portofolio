// Indonesian copy for the UNARA People case study, keyed by the exact English string.
export const idCase: Record<string, string> = {
  "Back to selected work": "Kembali ke karya pilihan",
  "Gera Anggara Putra / Case study": "Gera Anggara Putra / Studi kasus",
  "Flagship backend project · Multi-company HRIS": "Proyek backend utama · HRIS multi-perusahaan",
  "An HR platform where policy, daily operations, and payroll outcomes must stay consistent across company boundaries.":
    "Platform HR di mana kebijakan, operasional harian, dan hasil payroll harus tetap konsisten di setiap perusahaan.",
  "I designed, built, and integrated the API Gateway, Master Service, Transaction Service, Report Service, and observability stack. My work spans the approval lifecycle, online and offline attendance, patrol from setup to field evidence, payroll accuracy, data import/export, access control, reporting, and production visibility.":
    "Saya merancang, membangun, dan mengintegrasikan API Gateway, Master Service, Transaction Service, Report Service, dan stack observability. Pekerjaan saya mencakup siklus persetujuan, absensi online dan offline, patroli dari pengaturan hingga bukti di lapangan, akurasi payroll, impor/ekspor data, kontrol akses, laporan, dan visibilitas produksi.",
  "My scope": "Cakupan saya",
  "Four application services": "Empat layanan aplikasi",
  "One observability stack": "Satu stack observability",
  "Go services behind one gateway": "layanan Go di balik satu gateway",
  "request types on one approval lifecycle": "jenis pengajuan dalam satu siklus persetujuan",
  "records streamed in a single export": "data dialirkan dalam satu kali ekspor",
  "Tens of thousands": "Puluhan ribu",
  "report types: Excel, PDF, bank, DJP": "jenis laporan: Excel, PDF, bank, DJP",
  "per-employee PAYFIELD slots for formulas": "slot PAYFIELD per karyawan untuk formula",
  "S3-compatible storage": "Storage kompatibel S3",
  "System architecture": "Arsitektur sistem",
  "Four application services, one observability stack.": "Empat layanan aplikasi, satu stack observability.",
  "The gateway controls public access. Master Service owns rules and reference data; Transaction Service owns business events and results. Report Service owns reporting read models and payslip documents, while observability monitors the service boundaries.":
    "Gateway mengontrol akses publik. Master Service memegang aturan dan data referensi; Transaction Service memegang event bisnis dan hasilnya. Report Service memegang read model laporan dan dokumen slip gaji, sementara observability memantau batas antarlayanan.",
  "Trust and traffic": "Kepercayaan dan lalu lintas",
  "A Go reverse proxy routes requests by longest prefix, validates sessions through Master Service, checks menu permissions, and signs requests sent upstream.":
    "Reverse proxy berbasis Go yang mengarahkan request berdasarkan prefix terpanjang, memvalidasi sesi melalui Master Service, memeriksa izin menu, dan menandatangani request yang diteruskan ke layanan di belakangnya.",
  "Rules and reference data": "Aturan dan data referensi",
  "The source of truth for companies, employees and dated career transitions, organization, shifts, approval flows, payroll definitions, patrol setup, and leave balances.":
    "Sumber kebenaran untuk perusahaan, karyawan beserta riwayat kariernya, struktur organisasi, shift, alur persetujuan, definisi payroll, pengaturan patroli, dan saldo cuti.",
  "Transactional workflows": "Alur kerja transaksional",
  "Runs attendance, leave, WFH, overtime, work permit and correction requests, approvals, patrol, payroll, and performance calculation using Master Service rules.":
    "Menjalankan absensi, pengajuan cuti, WFH, lembur, izin kerja, dan koreksi, persetujuan, patroli, payroll, serta perhitungan kinerja berdasarkan aturan dari Master Service.",
  "Read models and documents": "Read model dan dokumen",
  "Stores performance results and published payslip snapshots in its own database. Serves dashboards, reports, and payslip documents.":
    "Menyimpan hasil kinerja dan snapshot slip gaji yang sudah diterbitkan di database-nya sendiri. Menyajikan dashboard, laporan, dan dokumen slip gaji.",
  "Operational evidence": "Bukti operasional",
  "Prometheus metrics, Grafana dashboards, Loki logs, Alloy collection, and alerts support investigation across the services.":
    "Metrik Prometheus, dashboard Grafana, log Loki, pengumpulan data dengan Alloy, dan peringatan mendukung penelusuran masalah di seluruh layanan.",
  "Client → API Gateway → domain service · Master outbox → Transaction inbox → recalculation job → result + outbox → Report read model · metrics and logs → observability":
    "Klien → API Gateway → layanan domain · outbox Master → inbox Transaction → job perhitungan ulang → hasil + outbox → read model Report · metrik dan log → observability",
  "Security and tenancy": "Keamanan dan tenancy",
  "Every request proves where it came from.": "Setiap request membuktikan asalnya.",
  "I built the gateway as the only way into the system. Trust is established once at the edge, carried as signed context, and enforced again in every company-scoped query.":
    "Saya membangun gateway sebagai satu-satunya pintu masuk ke sistem. Kepercayaan ditetapkan sekali di sisi terluar, dibawa sebagai konteks yang ditandatangani, dan ditegakkan lagi di setiap query yang dibatasi per perusahaan.",
  "Identity is injected, never trusted": "Identitas disisipkan, bukan dipercaya begitu saja",
  "The gateway strips any identity headers a client sends, introspects the session with Master Service under a short timeout, then injects user, company, session, and employee context. Upstream services rely on that context instead of re-validating tokens.":
    "Gateway membuang semua header identitas yang dikirim klien, memeriksa sesi ke Master Service dengan timeout singkat, lalu menyisipkan konteks pengguna, perusahaan, sesi, dan karyawan. Layanan di belakangnya mengandalkan konteks itu tanpa perlu memvalidasi token lagi.",
  "Signed, replay-resistant service calls": "Panggilan antarlayanan yang ditandatangani dan tahan replay",
  "Every upstream request carries an HMAC-SHA256 signature over method, path, timestamp, and a random nonce, so services reject requests that bypass the gateway or replay an old one. Internal endpoints additionally require an internal API key, and the gateway refuses to start without its secret.":
    "Setiap request ke layanan di belakang gateway membawa tanda tangan HMAC-SHA256 atas method, path, timestamp, dan nonce acak, sehingga layanan menolak request yang melewati gateway atau mengulang request lama. Endpoint internal juga mewajibkan API key internal, dan gateway tidak akan berjalan tanpa secret-nya.",
  "Revocable sessions, not stateless JWTs": "Sesi yang bisa dicabut, bukan JWT stateless",
  "Sessions live in Master Service, so logout and access removal take effect immediately. Login issues access and refresh tokens; password recovery uses OTP, onboarding uses invitations, and administrators sign in through a separate flow.":
    "Sesi disimpan di Master Service, sehingga logout dan pencabutan akses langsung berlaku. Login menghasilkan access token dan refresh token; pemulihan kata sandi memakai OTP, onboarding memakai undangan, dan administrator masuk melalui alur terpisah.",
  "Tenancy enforced in every query": "Tenancy ditegakkan di setiap query",
  "Company scope comes only from the gateway's company header, never from a request body, and every repository filters by it. One user can work across several companies through explicit company access, while each company's data stays isolated.":
    "Cakupan perusahaan hanya diambil dari header perusahaan yang dipasang gateway, tidak pernah dari body request, dan setiap repository memfilter berdasarkan itu. Satu pengguna bisa bekerja di beberapa perusahaan melalui akses yang diberikan secara eksplisit, sementara data setiap perusahaan tetap terisolasi.",
  "Traffic that degrades gracefully": "Lalu lintas yang tetap terkendali saat terganggu",
  "A two-layer token bucket limits per client IP (using the trusted right-most forwarded address) and per user. Per-upstream circuit breakers, proxy timeouts, upload limits, and a connection pool keep one slow dependency from taking the gateway down with it.":
    "Token bucket dua lapis membatasi request per IP klien (menggunakan alamat forwarded paling kanan yang tepercaya) dan per pengguna. Circuit breaker per layanan, timeout proxy, batas upload, dan connection pool mencegah satu dependensi yang lambat ikut menjatuhkan gateway.",
  "Files through short-lived URLs": "File melalui URL berumur pendek",
  "Services stay stateless with no local disk. Clients receive signed URLs that expire in minutes, uploads go through presigned PUT or server-side multipart, and the database stores paths, never URLs. Exports land in a temporary location and are promoted only on success, so a failed job never exposes a corrupt file.":
    "Layanan tetap stateless tanpa disk lokal. Klien menerima signed URL yang kedaluwarsa dalam hitungan menit, upload dilakukan melalui presigned PUT atau multipart di sisi server, dan database hanya menyimpan path, bukan URL. Hasil ekspor disimpan di lokasi sementara dan baru dipindahkan jika berhasil, sehingga job yang gagal tidak pernah menampilkan file yang rusak.",
  "Live request trace · illustrative": "Jejak request langsung · ilustrasi",
  "Strip": "Bersihkan",
  "Introspect": "Periksa sesi",
  "Sign": "Tandatangani",
  "Service": "Layanan",
  "request received with a session token": "request diterima dengan token sesi",
  "client-supplied identity headers removed": "header identitas dari klien dibuang",
  "session valid · user and company injected": "sesi valid · pengguna dan perusahaan disisipkan",
  "menu and control permission allowed": "izin menu dan kontrol diberikan",
  "HMAC over method, path, time, and nonce": "HMAC atas method, path, waktu, dan nonce",
  "signature fresh · company-scoped query · 200 OK": "tanda tangan valid · query per perusahaan · 200 OK",
  "Permissions are modelled as menu and control pairs per role. The gateway checks them before proxying, the web app builds its sidebar from the same rules, and Report Service applies separate read and export levels.":
    "Izin dimodelkan sebagai pasangan menu dan kontrol untuk setiap peran. Gateway memeriksanya sebelum meneruskan request, aplikasi web menyusun sidebar dari aturan yang sama, dan Report Service menerapkan tingkat akses baca dan ekspor yang terpisah.",
  "Requests and approvals": "Pengajuan dan persetujuan",
  "A request is more than a status change.": "Pengajuan lebih dari sekadar perubahan status.",
  "I built the workflows that connect employee requests, configured approvers, company boundaries, attendance, and leave balances. Master Service defines who may decide; Transaction Service records each request and action.":
    "Saya membangun alur kerja yang menghubungkan pengajuan karyawan, penyetuju yang dikonfigurasi, batas perusahaan, absensi, dan saldo cuti. Master Service menentukan siapa yang berhak memutuskan; Transaction Service mencatat setiap pengajuan dan tindakannya.",
  "Request types": "Jenis pengajuan",
  "Leave": "Cuti",
  "Overtime": "Lembur",
  "Work permit": "Izin kerja",
  "Attendance correction": "Koreksi absensi",
  "Configure the route": "Atur alurnya",
  "Master Service defines approval levels, eligible approvers, and scope. Transaction Service resolves the applicable flow when a request is submitted.":
    "Master Service menentukan tingkat persetujuan, penyetuju yang berhak, dan cakupannya. Transaction Service menentukan alur yang berlaku saat pengajuan dikirim.",
  "Submit the request": "Kirim pengajuan",
  "Employees can draft and submit leave, overtime, WFH, work permit, or attendance correction requests. Transaction Service stores the request and its approval steps.":
    "Karyawan dapat menyusun draf dan mengirim pengajuan cuti, lembur, WFH, izin kerja, atau koreksi absensi. Transaction Service menyimpan pengajuan beserta tahapan persetujuannya.",
  "Act at the right level": "Bertindak di tingkat yang tepat",
  "The approver is checked against the request's assigned step. Approve, reject, and revision actions move the request through its lifecycle; supported approval lists also offer batch actions.":
    "Penyetuju dicocokkan dengan tahapan yang ditetapkan untuk pengajuan tersebut. Tindakan setujui, tolak, dan revisi menggerakkan pengajuan sepanjang siklusnya; daftar persetujuan tertentu juga mendukung tindakan massal.",
  "Apply the outcome": "Terapkan hasilnya",
  "For leave, submission holds balance, final approval commits it and updates eligible attendance days, while rejection or cancellation releases it. The next approver or employee is notified as appropriate.":
    "Untuk cuti, pengajuan menahan saldo, persetujuan akhir memotongnya dan memperbarui hari absensi terkait, sedangkan penolakan atau pembatalan mengembalikannya. Penyetuju berikutnya atau karyawan menerima notifikasi sesuai kebutuhan.",
  "The request owns its company context": "Pengajuan membawa konteks perusahaannya sendiri",
  "An approver can belong to another company. Identity is checked against the assigned approval step, while leave and attendance changes use the request's company.":
    "Penyetuju bisa berasal dari perusahaan lain. Identitasnya diperiksa terhadap tahapan persetujuan yang ditetapkan, sementara perubahan cuti dan absensi tetap memakai perusahaan dari pengajuan tersebut.",
  "Leave balance follows the decision": "Saldo cuti mengikuti keputusan",
  "Master Service keeps the balance ledger: submitted days are held, final approval commits them, rejection or cancellation releases them, and revisions adjust the allocation. The hold, commit, and release protocol spans two services, so a balance cannot be booked twice.":
    "Master Service menyimpan buku saldo: hari yang diajukan ditahan, persetujuan akhir memotongnya, penolakan atau pembatalan mengembalikannya, dan revisi menyesuaikan alokasinya. Protokol tahan, potong, dan kembalikan ini berjalan di dua layanan, sehingga saldo tidak bisa terpakai dua kali.",
  "Approval flows are configured per company and request type, with levels resolved by position, specific employee, or company scope. Drafts stay private to the employee, submitted requests can be cancelled until a decision, and HR sees every request type in one submission view with export.":
    "Alur persetujuan dikonfigurasi per perusahaan dan jenis pengajuan, dengan tingkat yang ditentukan berdasarkan jabatan, karyawan tertentu, atau cakupan perusahaan. Draf hanya terlihat oleh karyawan, pengajuan yang sudah dikirim bisa dibatalkan sebelum diputuskan, dan HR melihat semua jenis pengajuan dalam satu tampilan lengkap dengan fitur ekspor.",
  "Problem": "Masalah",
  "Payroll and attendance workflows can fail halfway or silently duplicate when consistency is not designed in from the start.":
    "Alur payroll dan absensi bisa gagal di tengah jalan atau terduplikasi tanpa disadari jika konsistensi tidak dirancang sejak awal.",
  "Implementation": "Implementasi",
  "Built and integrated the API Gateway, Master Service, Transaction Service, Report Service, and observability stack, with clear ownership of policy, transactions, and reporting data.":
    "Membangun dan mengintegrasikan API Gateway, Master Service, Transaction Service, Report Service, dan stack observability, dengan kepemilikan yang jelas atas kebijakan, transaksi, dan data laporan.",
  "Delivered": "Hasil",
  "Connected domain ownership, online and offline attendance, approvals, patrol sync, payroll, reporting read models, and traceable operations across four services.":
    "Menghubungkan kepemilikan domain, absensi online dan offline, persetujuan, sinkronisasi patroli, payroll, read model laporan, dan operasional yang bisa ditelusuri di empat layanan.",
  "Interactive demo · Sample data": "Demo interaktif · Data contoh",
  "One request. Every decision matters.": "Satu pengajuan. Setiap keputusan berarti.",
  "Step into both sides of a leave request. See what happens to approvals, reserved days, and attendance.":
    "Rasakan kedua sisi pengajuan cuti. Lihat apa yang terjadi pada persetujuan, hari yang ditahan, dan absensi.",
  "Reset demo": "Ulang demo",
  "Choose a guided scenario": "Pilih skenario terpandu",
  "01 · Approve a request": "01 · Setujui pengajuan",
  "02 · Handle a revision": "02 · Tangani revisi",
  "03 · Recover a delivery ↗": "03 · Pulihkan pengiriman ↗",
  "Next step.": "Langkah berikutnya.",
  "Choose dates and submit as Employee. The balance will be reserved.": "Pilih tanggal dan kirim sebagai Karyawan. Saldo akan ditahan.",
  "Explore as": "Jelajahi sebagai",
  "Employee": "Karyawan",
  "Manager": "Atasan",
  "Your leave request": "Pengajuan cuti Anda",
  "Annual leave · Sample employee": "Cuti tahunan · Karyawan contoh",
  "Start date": "Tanggal mulai",
  "End date": "Tanggal selesai",
  "working days - Weekends excluded": "hari kerja - tidak termasuk akhir pekan",
  "Sample schedule: Monday-Friday, no holidays. Choose a range within the 12-day balance.":
    "Jadwal contoh: Senin-Jumat, tanpa hari libur. Pilih rentang tanggal dalam saldo 12 hari.",
  "Reason": "Alasan",
  "Personal leave": "Keperluan pribadi",
  "Submit request": "Kirim pengajuan",
  "The approval route": "Alur persetujuan",
  "Create & revise": "Buat & revisi",
  "Sequential approval": "Persetujuan berurutan",
  "Master Service · Balance ledger": "Master Service · Buku saldo",
  "Available": "Tersedia",
  "Reserved": "Ditahan",
  "Used": "Terpakai",
  "12 days in this sample policy. Submission reserves days; final approval commits them.":
    "12 hari dalam kebijakan contoh ini. Pengajuan menahan hari cuti; persetujuan akhir memotongnya.",
  "Start as the employee. Submit a request, then switch to its assigned approver.":
    "Mulai sebagai karyawan. Kirim pengajuan, lalu beralih ke penyetuju yang ditetapkan.",
  "Follow the service events": "Ikuti event antarlayanan",
  "Sample policy loaded · 12 days available · Manager → HR": "Kebijakan contoh dimuat · 12 hari tersedia · Atasan → HR",
  "A local simulation of the verified leave workflow, not a live HR system. Two approvers and 12 days are sample configuration. This sample counts Monday-Friday inclusively; production uses employee schedules, OFF days, and applicable rules. This demo covers submission, sequential decisions, revision, and pending cancellation.":
    "Simulasi lokal dari alur cuti yang sudah terverifikasi, bukan sistem HR yang sedang berjalan. Dua penyetuju dan 12 hari adalah konfigurasi contoh. Contoh ini menghitung Senin-Jumat secara inklusif; di production digunakan jadwal karyawan, hari OFF, dan aturan yang berlaku. Demo ini mencakup pengajuan, keputusan berurutan, revisi, dan pembatalan yang tertunda.",
  "Interactive architecture · Source-informed simulation": "Arsitektur interaktif · Simulasi berdasarkan kode sumber",
  "Follow the work. Understand the boundaries.": "Ikuti alurnya. Pahami batasnya.",
  "Select a service to explore its ownership, or walk through an operational change and its asynchronous reporting path.":
    "Pilih sebuah layanan untuk melihat tanggung jawabnya, atau telusuri sebuah perubahan operasional beserta jalur laporan asinkronnya.",
  "Solid: HTTP / local work · Dashed: telemetry": "Garis penuh: HTTP / proses lokal · Garis putus: telemetri",
  "Follow one request, step by step": "Ikuti satu request, langkah demi langkah",
  "Use the control directly below the map. The highlighted connection shows what happens at each step.":
    "Gunakan kontrol tepat di bawah peta. Koneksi yang disorot menunjukkan apa yang terjadi di setiap langkah.",
  "Send request": "Kirim request",
  "Start the walkthrough to send a request across the map.": "Mulai panduan untuk mengirim request melintasi peta.",
  "A simplified trace. Master is called for context; background delivery and telemetry are separate from the original HTTP request.":
    "Jejak yang disederhanakan. Master dipanggil untuk mengambil konteks; pengiriman di latar belakang dan telemetri terpisah dari request HTTP awal.",
  "The public boundary": "Batas publik",
  "Routes public requests, introspects identity with Master Service, checks menu permissions, and signs upstream requests. Business calculations stay in their owning service.":
    "Mengarahkan request publik, memeriksa identitas ke Master Service, memeriksa izin menu, dan menandatangani request ke layanan berikutnya. Perhitungan bisnis tetap berada di layanan pemiliknya.",
  "Why this boundary matters": "Mengapa batas ini penting",
  "One controlled entry point keeps authentication and routing consistent.": "Satu pintu masuk yang terkontrol menjaga autentikasi dan routing tetap konsisten.",
  "Resilience lab": "Lab ketahanan",
  "Make something go wrong.": "Coba buat sesuatu gagal.",
  "Reset simulation": "Ulang simulasi",
  "01 · Duplicate inspection": "01 · Inspeksi ganda",
  "02 · Report unavailable": "02 · Report tidak tersedia",
  "Try it: send the inspection twice. Compare requests sent with inspections stored.":
    "Coba kirim inspeksi dua kali. Bandingkan jumlah request yang dikirim dengan inspeksi yang tersimpan.",
  "Two sends. One inspection.": "Dua kali kirim. Satu inspeksi.",
  "A mobile client may resend an inspection after losing the response. For this patrol path, Transaction looks up the existing inspection using employee context, company, and idempotency key; the database also prevents a duplicate insert.":
    "Aplikasi mobile bisa mengirim ulang inspeksi setelah kehilangan respons. Pada alur patroli ini, Transaction mencari inspeksi yang sudah ada berdasarkan konteks karyawan, perusahaan, dan idempotency key; database juga mencegah data ganda tersimpan.",
  "Simulated state · Not production metrics": "Status simulasi · Bukan metrik production",
  "Sample key: same-inspection / same-company": "Key contoh: same-inspection / same-company",
  "Send inspection": "Kirim inspeksi",
  "Requests sent": "Request terkirim",
  "Inspections stored": "Inspeksi tersimpan",
  "Send a sample patrol inspection to begin.": "Kirim contoh inspeksi patroli untuk memulai.",
  "Idempotency has a scope.": "Idempotensi punya cakupan.",
  "This models the verified patrol inspection path, not a global guarantee for every API. The sample key is a readable label; production validates its UUID format.":
    "Ini memodelkan alur inspeksi patroli yang sudah terverifikasi, bukan jaminan untuk semua API. Key contoh dibuat agar mudah dibaca; di production formatnya divalidasi sebagai UUID.",
  "No extra broker is needed for this check.": "Pengecekan ini tidak membutuhkan broker tambahan.",
  "The uniqueness constraint and existing-record lookup operate at the write boundary. They solve duplicate inspection creation, not message delivery.":
    "Unique constraint dan pencarian data yang sudah ada bekerja di titik penulisan. Keduanya mengatasi pembuatan inspeksi ganda, bukan pengiriman pesan.",
  "Local, deterministic educational simulations. Timing is controlled by you. No production requests, credentials, customer data, or infrastructure changes.":
    "Simulasi edukatif lokal yang deterministik. Waktunya Anda yang mengatur. Tidak ada request ke production, kredensial, data pelanggan, atau perubahan infrastruktur.",
  "Daily operations": "Operasional harian",
  "Attendance that follows the real working day.": "Absensi yang mengikuti hari kerja sebenarnya.",
  "I built clock-in and clock-out around shift and location context, support connectivity gaps, and produce records that can be audited and used by payroll. Offline attendance follows the same business processing path when the device reconnects.":
    "Saya membangun clock-in dan clock-out berdasarkan konteks shift dan lokasi, mendukung kondisi tanpa koneksi, dan menghasilkan data yang bisa diaudit dan dipakai payroll. Absensi offline mengikuti jalur pemrosesan bisnis yang sama saat perangkat kembali terhubung.",
  "Resolve the working context": "Tentukan konteks kerja",
  "Master Service supplies the employee's current shift, schedule changes, OFF day, geolocation, and flexible-location rules before a clock action is evaluated.":
    "Master Service menyediakan shift karyawan saat ini, perubahan jadwal, hari OFF, geolokasi, dan aturan lokasi fleksibel sebelum sebuah absensi dievaluasi.",
  "Clock in, online or offline": "Clock-in, online maupun offline",
  "The normal clock flow validates time and location. For a lost connection, the app can record an event with its capture time using a scoped offline token and a signed event payload.":
    "Alur absensi normal memvalidasi waktu dan lokasi. Saat koneksi terputus, aplikasi dapat mencatat event beserta waktu pengambilannya menggunakan token offline yang dibatasi cakupannya dan payload event yang ditandatangani.",
  "Sync without double counting": "Sinkronisasi tanpa perhitungan ganda",
  "On reconnect, Transaction Service checks the token, signature, event age, and employee identity; deduplicates the client event ID; then runs the shared clock processing path and keeps both capture and receipt times.":
    "Saat kembali terhubung, Transaction Service memeriksa token, tanda tangan, umur event, dan identitas karyawan; menghapus duplikat berdasarkan client event ID; lalu menjalankan jalur pemrosesan absensi yang sama dan menyimpan waktu pengambilan sekaligus waktu diterima.",
  "The shift is fixed at clock-in": "Shift dikunci saat clock-in",
  "Clock-in reads fresh shift context, bypassing the cache, and stores the shift it used. Clock-out evaluates against that stored shift, so a schedule edit in the middle of the day cannot rewrite how the day is judged. GPS radius rules apply unless an approved WFH or a flexible-location rule says otherwise.":
    "Clock-in membaca konteks shift terbaru tanpa melalui cache, lalu menyimpan shift yang dipakai. Clock-out dievaluasi terhadap shift yang tersimpan itu, sehingga perubahan jadwal di tengah hari tidak mengubah penilaian hari tersebut. Aturan radius GPS berlaku kecuali ada WFH yang disetujui atau aturan lokasi fleksibel.",
  "From raw clocks to payroll metrics": "Dari data absensi mentah ke metrik payroll",
  "Day metrics such as TCD, TWD, and AWD respect join and end dates, holidays, OFF days, and attendance statuses; admin overrides win over raw facts.":
    "Metrik harian seperti TCD, TWD, dan AWD memperhitungkan tanggal bergabung dan berakhir, hari libur, hari OFF, dan status absensi; override dari admin lebih diutamakan daripada data mentah.",
  "Overtime is converted per approved day: minimum minutes, deductions, rounding with a cap, then hours, with separate rules for holidays and normal days.":
    "Lembur dikonversi per hari yang disetujui: menit minimum, potongan, pembulatan dengan batas maksimal, lalu dijadikan jam, dengan aturan terpisah untuk hari libur dan hari biasa.",
  "Lateness and early leave are stored as TARDINESS and UNDERTIME minutes, both before and after overrides.":
    "Keterlambatan dan pulang lebih awal disimpan sebagai menit TARDINESS dan UNDERTIME, baik sebelum maupun sesudah override.",
  "Metrics are stored as key-value rows, so a new attendance code becomes a formula token without a schema change.":
    "Metrik disimpan sebagai baris key-value, sehingga kode absensi baru bisa langsung menjadi token formula tanpa mengubah skema.",
  "Daily summaries, attendance reports, and audited corrections complete the operational flow; attendance metrics also feed payroll calculation.":
    "Ringkasan harian, laporan absensi, dan koreksi yang tercatat melengkapi alur operasional; metrik absensi juga menjadi input perhitungan payroll.",
  "End-to-end ownership": "Tanggung jawab menyeluruh",
  "Patrol from setup to field evidence.": "Patroli dari pengaturan hingga bukti di lapangan.",
  "I designed and implemented the patrol feature across master configuration, mobile inspections, offline synchronization, scheduled follow-up, and permission controls.":
    "Saya merancang dan mengimplementasikan fitur patroli, mulai dari konfigurasi master, inspeksi lewat aplikasi mobile, sinkronisasi offline, tindak lanjut terjadwal, hingga kontrol izin.",
  "Define the round": "Tentukan putaran patroli",
  "Master Service owns areas, asset checklists, QR codes, shift assignments, eligible employees, and location rules. Transaction Service takes a snapshot for the active round.":
    "Master Service memegang area, checklist aset, kode QR, penugasan shift, karyawan yang berhak, dan aturan lokasi. Transaction Service mengambil snapshot untuk putaran yang sedang aktif.",
  "Inspect in the field": "Inspeksi di lapangan",
  "The mobile flow shows area progress, validates QR scans, and records checklists, location attempts, photos, found items, and notes. An area can be inspected more than once; its latest inspection drives the visible status.":
    "Alur di aplikasi mobile menampilkan progres per area, memvalidasi pemindaian QR, dan mencatat checklist, percobaan lokasi, foto, temuan, serta catatan. Satu area bisa diinspeksi lebih dari sekali; inspeksi terakhir menentukan status yang ditampilkan.",
  "Complete and reconcile": "Selesaikan dan rekonsiliasi",
  "An offline package contains the authorized round snapshot. Sync validates ownership, shift time, package expiry, and QR membership; an idempotency key prevents duplicate inspections on retries.":
    "Paket offline berisi snapshot putaran yang diizinkan. Sinkronisasi memvalidasi kepemilikan, waktu shift, masa berlaku paket, dan keanggotaan QR; idempotency key mencegah inspeksi ganda saat terjadi retry.",
  "Scheduled work marks unfinished or missed rounds only for eligible, assigned employees. Inspection results distinguish safe conditions, findings, and missing items, making the latest field evidence visible to supervisors.":
    "Proses terjadwal menandai putaran yang belum selesai atau terlewat hanya untuk karyawan yang berhak dan ditugaskan. Hasil inspeksi membedakan kondisi aman, temuan, dan barang yang hilang, sehingga bukti lapangan terbaru terlihat oleh supervisor.",
  "Performance moves from events to evidence.": "Kinerja bergerak dari event menjadi bukti.",
  "I built a worker that maintains performance periods and recalculates affected employees in the background. Its database-backed inbox, jobs, and outbox separate calculation from delivery; payroll follows its own processing path.":
    "Saya membangun worker yang mengelola periode kinerja dan menghitung ulang karyawan yang terdampak di latar belakang. Inbox, job, dan outbox berbasis database memisahkan perhitungan dari pengiriman; payroll memiliki jalur pemrosesannya sendiri.",
  "Capture changes": "Tangkap perubahan",
  "Master Service publishes employee changes through an outbox into Transaction Service's persistent inbox. Daily background sync keeps periods current; attendance and assignment changes also schedule recalculation.":
    "Master Service menerbitkan perubahan data karyawan melalui outbox ke inbox permanen milik Transaction Service. Sinkronisasi harian di latar belakang menjaga periode tetap terbaru; perubahan absensi dan penugasan juga menjadwalkan perhitungan ulang.",
  "Coalesce and calculate": "Gabungkan dan hitung",
  "One database job per employee and period merges repeated changes by date range and requested version. Workers claim batches with SKIP LOCKED, calculate attendance, discipline, absence, corrections, overtime, and early arrivals, then record results or failures.":
    "Satu job di database untuk setiap karyawan dan periode menggabungkan perubahan berulang berdasarkan rentang tanggal dan versi yang diminta. Worker mengambil batch dengan SKIP LOCKED, menghitung absensi, kedisiplinan, ketidakhadiran, koreksi, lembur, dan kedatangan lebih awal, lalu mencatat hasil atau kegagalannya.",
  "Publish a versioned result": "Terbitkan hasil berversi",
  "A single SQL statement saves each result and its delivery outbox entry. The dispatcher sends batches to Report Service through an internal API; Report accepts newer versions for dashboards and summaries. Queue and delivery metrics reveal backlog and failures.":
    "Satu statement SQL menyimpan setiap hasil beserta entri outbox pengirimannya. Dispatcher mengirim batch ke Report Service melalui API internal; Report menerima versi yang lebih baru untuk dashboard dan ringkasan. Metrik antrean dan pengiriman memperlihatkan tumpukan pekerjaan dan kegagalan.",
  "Accuracy at scale": "Akurasi dalam skala besar",
  "Payroll is a process, not a sum.": "Payroll adalah proses, bukan sekadar penjumlahan.",
  "The calculation path combines dated HR data, attendance, formulas, tax rules, and an auditable result. I built this flow and fixed cases that affected result accuracy, including attendance status interpretation and duplicate overtime payment.":
    "Jalur perhitungannya menggabungkan data HR berdasarkan tanggal berlaku, absensi, formula, aturan pajak, dan hasil yang bisa diaudit. Saya membangun alur ini dan memperbaiki kasus yang memengaruhi akurasi hasil, termasuk interpretasi status absensi dan pembayaran lembur ganda.",
  "Select": "Pilih",
  "Choose the payroll period and employees; reject locked or already-running periods.": "Pilih periode payroll dan karyawan; tolak periode yang terkunci atau sedang diproses.",
  "Resolve": "Tentukan",
  "Read effective-dated salary and PAYFIELD values against the pay date, plus attendance metrics and approved overrides.":
    "Baca nilai gaji dan PAYFIELD yang berlaku pada tanggal pembayaran, ditambah metrik absensi dan override yang disetujui.",
  "Evaluate": "Evaluasi",
  "Sort component dependencies, evaluate formulas, and apply configured rounding.": "Urutkan dependensi komponen, evaluasi formula, dan terapkan pembulatan yang dikonfigurasi.",
  "Tax": "Pajak",
  "Calculate TER-based PPh21 with GROSS, NET gross-up, or TAX_BORNE treatment.": "Hitung PPh21 berbasis TER dengan metode GROSS, NET gross-up, atau TAX_BORNE.",
  "Persist": "Simpan",
  "Save component-level results and the formula context as an auditable snapshot.": "Simpan hasil per komponen dan konteks formulanya sebagai snapshot yang bisa diaudit.",
  "Deliver": "Kirim",
  "Stream progress through SSE and inspect per-employee failures. Transaction Service retains payroll results for reports, bank files, and Coretax exports; a separate outbox publishes payslip data to Report Service.":
    "Alirkan progres melalui SSE dan periksa kegagalan per karyawan. Transaction Service menyimpan hasil payroll untuk laporan, file bank, dan ekspor Coretax; outbox terpisah menerbitkan data slip gaji ke Report Service.",
  "Inside the calculation engine": "Di dalam mesin perhitungan",
  "Exact money arithmetic": "Aritmetika uang yang presisi",
  "The formula engine evaluates with decimal arithmetic instead of floats, supports comparisons, AND/OR, IIF, DATEDIFF, and date helpers, and resolves conditional $VARIABLES by first match.":
    "Mesin formula menghitung dengan aritmetika desimal, bukan float, mendukung perbandingan, AND/OR, IIF, DATEDIFF, dan fungsi tanggal, serta menentukan $VARIABLES bersyarat berdasarkan kecocokan pertama.",
  "Dependency-ordered components": "Komponen diurutkan berdasarkan dependensi",
  "Components reference each other with @CODE. A dependency graph is sorted with Kahn's algorithm before evaluation, and a cycle is rejected with an explicit error instead of producing a wrong amount.":
    "Komponen saling merujuk dengan @CODE. Graf dependensi diurutkan dengan algoritma Kahn sebelum dievaluasi, dan siklus ditolak dengan error yang jelas alih-alih menghasilkan angka yang salah.",
  "Overrides with an audit trail": "Override dengan jejak audit",
  "Per-employee overrides follow a fixed priority (fixed value, default, override formula, master formula) and every change keeps a before-and-after log.":
    "Override per karyawan mengikuti prioritas tetap (nilai tetap, default, formula override, formula master), dan setiap perubahan menyimpan log sebelum dan sesudahnya.",
  "Tax mode per employee": "Metode pajak per karyawan",
  "GROSS deducts PPh21, TAX_BORNE calculates without deducting, and NET grosses up iteratively, capped at ten passes, because the allowance can move income into another TER bracket.":
    "GROSS memotong PPh21, TAX_BORNE menghitung tanpa memotong, dan NET melakukan gross-up secara iteratif dengan batas sepuluh kali, karena tunjangan pajak bisa memindahkan penghasilan ke golongan TER lain.",
  "One run per period": "Satu proses per periode",
  "A second process request for a running period returns 409. Employees are processed independently, so one failure is recorded and retried without stopping the rest.":
    "Permintaan proses kedua untuk periode yang sedang berjalan mengembalikan 409. Setiap karyawan diproses secara terpisah, sehingga satu kegagalan dicatat dan diulang tanpa menghentikan yang lain.",
  "Missing data is a failure, not zero": "Data yang hilang adalah kegagalan, bukan nol",
  "An employee without attendance results fails visibly. Results are upserted per cycle with formula context, attendance breakdown, PTKP, TER category, and rate stored as a snapshot.":
    "Karyawan tanpa hasil absensi akan gagal secara terlihat. Hasil disimpan per siklus beserta konteks formula, rincian absensi, PTKP, kategori TER, dan tarifnya sebagai snapshot.",
  "After the numbers are right": "Setelah angkanya benar",
  "Period close and the next cycle": "Tutup periode dan siklus berikutnya",
  "Closing checks that no run is active and every eligible employee has a result, then locks the cycle, advances dates by the period frequency with end-of-month handling (31 Aug becomes 30 Sep), opens the next cycle, and resets one-off overrides such as bonuses or THR.":
    "Penutupan memastikan tidak ada proses yang aktif dan setiap karyawan yang berhak sudah punya hasil, lalu mengunci siklus, memajukan tanggal sesuai frekuensi periode dengan penanganan akhir bulan (31 Agustus menjadi 30 September), membuka siklus berikutnya, dan mengatur ulang override satu kali seperti bonus atau THR.",
  "Bank transfer files": "File transfer bank",
  "A four-step flow filters, selects, previews, and exports files in BCA, BRI, and MCM formats, split per company account, with an exception report for rows that cannot be paid.":
    "Alur empat langkah untuk memfilter, memilih, meninjau, dan mengekspor file dalam format BCA, BRI, dan MCM, dipisah per rekening perusahaan, lengkap dengan laporan pengecualian untuk baris yang tidak bisa dibayarkan.",
  "Coretax reporting": "Pelaporan Coretax",
  "Tax exports produce BPMP XML or Excel, use NPWP with NIK as fallback, and split files per tax location into a ZIP archive when a company reports under several employer IDs.":
    "Ekspor pajak menghasilkan BPMP dalam format XML atau Excel, memakai NPWP dengan NIK sebagai cadangan, dan memisahkan file per lokasi pajak ke dalam arsip ZIP jika perusahaan melapor dengan beberapa ID pemberi kerja.",
  "NET mode iterates the tax allowance because gross-up can move taxable income into a different TER bracket. A failed employee can be inspected and reprocessed before the period is closed.":
    "Metode NET menghitung tunjangan pajak secara iteratif karena gross-up bisa memindahkan penghasilan kena pajak ke golongan TER yang berbeda. Karyawan yang gagal bisa diperiksa dan diproses ulang sebelum periode ditutup.",
  "Calculated once. Presented where it matters.": "Dihitung sekali. Ditampilkan di tempat yang tepat.",
  "I built this service to own its reporting data and document workflow. It receives published results through internal contracts and also assembles overtime reports using service APIs.":
    "Saya membangun layanan ini untuk memegang data laporan dan alur dokumennya sendiri. Layanan ini menerima hasil yang diterbitkan melalui kontrak internal dan juga menyusun laporan lembur menggunakan API layanan lain.",
  "Performance read model": "Read model kinerja",
  "Transaction Service calculates and sends performance results. Report Service stores newer result versions in its own database, then serves summaries, dashboards, performance and attendance detail, and dashboard export without recalculating performance.":
    "Transaction Service menghitung dan mengirim hasil kinerja. Report Service menyimpan versi hasil yang lebih baru di database-nya sendiri, lalu menyajikan ringkasan, dashboard, detail kinerja dan absensi, serta ekspor dashboard tanpa menghitung ulang kinerja.",
  "Payslip documents": "Dokumen slip gaji",
  "A Transaction Service outbox publishes payslip snapshots and components through an internal API. Report Service saves them, then its document worker claims available work, builds a PDF, uploads it through the storage integration, updates its status and path, and triggers a notification.":
    "Outbox di Transaction Service menerbitkan snapshot dan komponen slip gaji melalui API internal. Report Service menyimpannya, lalu worker dokumen mengambil pekerjaan yang tersedia, membuat PDF, mengunggahnya melalui integrasi storage, memperbarui status dan path-nya, lalu memicu notifikasi.",
  "Reports across boundaries": "Laporan lintas layanan",
  "Overtime reporting combines employee and rule context from Master Service with overtime source data from Transaction Service through service APIs, without reading either service's database directly.":
    "Laporan lembur menggabungkan konteks karyawan dan aturan dari Master Service dengan data lembur dari Transaction Service melalui API, tanpa membaca database kedua layanan secara langsung.",
  "Payslips are available only for closed cycles and sit behind a second password that issues a short-lived token. A wrong payslip password returns 422 rather than 401, so the app does not sign the employee out. A database unique constraint prevents duplicate publication, the worker pool skips employees already published, and if a ready file is missing, the endpoint schedules regeneration and reports that the document is being recreated.":
    "Slip gaji hanya tersedia untuk siklus yang sudah ditutup dan dilindungi kata sandi kedua yang menghasilkan token berumur pendek. Kata sandi slip gaji yang salah mengembalikan 422, bukan 401, agar aplikasi tidak mengeluarkan karyawan dari akunnya. Unique constraint di database mencegah penerbitan ganda, worker pool melewati karyawan yang sudah diterbitkan, dan jika file yang seharusnya siap tidak ditemukan, endpoint menjadwalkan pembuatan ulang dan memberi tahu bahwa dokumen sedang dibuat kembali.",
  "Around the core workflows": "Di sekitar alur kerja utama",
  "The records that make HR decisions defensible.": "Data yang membuat keputusan HR bisa dipertanggungjawabkan.",
  "I also built the employee history, contract, and notification flows that connect the daily workflows to the people they affect.":
    "Saya juga membangun alur riwayat karyawan, kontrak, dan notifikasi yang menghubungkan alur kerja harian dengan orang-orang yang terdampak.",
  "Career history with effective dates": "Riwayat karier dengan tanggal berlaku",
  "Promotions, transfers, status changes, and resignations are recorded as career transitions, individually or by bulk upload, instead of editing an employee's department in place.":
    "Promosi, mutasi, perubahan status, dan pengunduran diri dicatat sebagai transisi karier, satu per satu atau melalui upload massal, alih-alih langsung mengubah departemen karyawan.",
  "Contracts and offboarding": "Kontrak dan offboarding",
  "Contract PDFs are generated from templates with placeholders, expiring contracts are reported and notified to HR, and offboarding uses a pay-through date. Employees are deactivated, never hard-deleted.":
    "PDF kontrak dibuat dari template dengan placeholder, kontrak yang akan berakhir dilaporkan dan diberitahukan ke HR, dan offboarding memakai tanggal akhir pembayaran. Karyawan dinonaktifkan, tidak pernah dihapus permanen.",
  "Notifications that lead somewhere": "Notifikasi yang mengarah ke tujuan",
  "Push notifications through FCM, an in-app inbox with unread badges and deep links, and email for invitations, OTP, and resets. A device registers for push when the user signs in on it.":
    "Push notification melalui FCM, inbox di dalam aplikasi dengan penanda belum dibaca dan deep link, serta email untuk undangan, OTP, dan reset kata sandi. Perangkat terdaftar untuk push notification saat pengguna masuk di perangkat tersebut.",
  "Debugging story": "Cerita debugging",
  "When a large export stopped halfway.": "Saat ekspor besar berhenti di tengah jalan.",
  "Large exports and payroll progress stream over SSE through the gateway I built. Long streams were being cut off mid-response, although the upstream service was still working.":
    "Ekspor besar dan progres payroll dialirkan lewat SSE melalui gateway yang saya bangun. Stream yang panjang terputus di tengah respons, padahal layanan di belakangnya masih bekerja.",
  "Symptom": "Gejala",
  "Exports covering tens of thousands of attendance records take more than a minute. Streams through the gateway ended early, and users received an incomplete download or a stalled progress bar.":
    "Ekspor puluhan ribu data absensi membutuhkan lebih dari satu menit. Stream melalui gateway berakhir terlalu cepat, dan pengguna menerima unduhan yang tidak lengkap atau progress bar yang macet.",
  "Cause": "Penyebab",
  "The HTTP server's write timeout applies to the whole response. For a stream that legitimately runs longer than the timeout, Go closed the connection mid-stream.":
    "Write timeout pada server HTTP berlaku untuk seluruh respons. Untuk stream yang memang berjalan lebih lama dari batas waktu itu, Go menutup koneksi di tengah stream.",
  "Fix": "Solusi",
  "Only for GET stream and download paths, the gateway clears the write deadline through http.ResponseController. The logging wrapper implements Unwrap() so the controller still reaches the real connection; every other route keeps its timeout.":
    "Khusus untuk path GET stream dan unduhan, gateway menghapus write deadline melalui http.ResponseController. Wrapper logging mengimplementasikan Unwrap() agar controller tetap menjangkau koneksi aslinya; semua route lain tetap memakai timeout-nya.",
  "Engineering decisions": "Keputusan engineering",
  "What the implementation had to get right.": "Hal yang harus tepat dalam implementasinya.",
  "These choices connect the architecture to the real constraints of multi-company HR workflows: changing policy, unreliable connections, and results that must be explainable.":
    "Pilihan-pilihan ini menghubungkan arsitektur dengan batasan nyata alur kerja HR multi-perusahaan: kebijakan yang berubah, koneksi yang tidak stabil, dan hasil yang harus bisa dijelaskan.",
  "Domain ownership": "Kepemilikan domain",
  "Keep policy in one place.": "Simpan kebijakan di satu tempat.",
  "Constraint": "Batasan",
  "An employee's shift, location rules, approval route, and company context can change. A transaction needs the rules effective for that decision.":
    "Shift karyawan, aturan lokasi, alur persetujuan, dan konteks perusahaan bisa berubah. Sebuah transaksi membutuhkan aturan yang berlaku saat keputusan itu dibuat.",
  "Decision": "Keputusan",
  "Master Service owns policy and reference data. Transaction Service requests that context and stores the event or result it produces.":
    "Master Service memegang kebijakan dan data referensi. Transaction Service meminta konteks tersebut dan menyimpan event atau hasil yang dihasilkannya.",
  "Why it matters": "Mengapa ini penting",
  "Operational records do not depend on a second, drifting copy of HR policy.": "Data operasional tidak bergantung pada salinan kebijakan HR kedua yang bisa berbeda.",
  "Shift, location, approver, and company can all change after setup.": "Shift, lokasi, penyetuju, dan perusahaan bisa berubah setelah diatur.",
  "Copying policy into Transaction Service would drift silently.": "Menyalin kebijakan ke Transaction Service akan membuatnya berbeda tanpa disadari.",
  "So Transaction asks Master for the rules in effect at decision time.": "Jadi Transaction meminta aturan yang berlaku ke Master saat keputusan dibuat.",
  "And stores only the event or result it produced.": "Dan hanya menyimpan event atau hasil yang dihasilkannya.",
  "Offline attendance": "Absensi offline",
  "Reconnect without rewriting the rules.": "Terhubung kembali tanpa menulis ulang aturan.",
  "A clock event may arrive after capture, out of network order, or more than once after a retry.":
    "Event absensi bisa tiba setelah dicatat, tidak berurutan, atau lebih dari sekali setelah retry.",
  "Use a scoped offline token, signed event data, time and identity checks, and a client event ID. Valid events enter the shared clock processing path.":
    "Gunakan token offline dengan cakupan terbatas, data event yang ditandatangani, pengecekan waktu dan identitas, serta client event ID. Event yang valid masuk ke jalur pemrosesan absensi yang sama.",
  "The system preserves when the action happened and when it was received, while rejecting duplicate submissions.":
    "Sistem menyimpan kapan aksi terjadi dan kapan diterima, sekaligus menolak pengiriman ganda.",
  "A device can reconnect late, out of order, or retry the same event.": "Perangkat bisa terhubung kembali terlambat, tidak berurutan, atau mengulang event yang sama.",
  "A separate offline rule path would be a second source of truth.": "Jalur aturan offline yang terpisah akan menjadi sumber kebenaran kedua.",
  "Sign the event, scope the token, check age and identity.": "Tandatangani event, batasi cakupan token, periksa umur dan identitasnya.",
  "Deduplicate by client event ID, then reuse the normal clock path.": "Hapus duplikat berdasarkan client event ID, lalu gunakan jalur absensi yang normal.",
  "Payroll accuracy": "Akurasi payroll",
  "Make the result explainable.": "Buat hasilnya bisa dijelaskan.",
  "Effective-dated pay, attendance, dependent formulas, tax modes, and partial failures all affect the final amount.":
    "Gaji berdasarkan tanggal berlaku, absensi, formula yang saling bergantung, metode pajak, dan kegagalan sebagian semuanya memengaruhi jumlah akhir.",
  "Order formula dependencies, save calculated components and context as a snapshot, expose progress, and allow failed employees to be retried.":
    "Urutkan dependensi formula, simpan komponen hasil perhitungan dan konteksnya sebagai snapshot, tampilkan progres, dan izinkan karyawan yang gagal untuk diproses ulang.",
  "Reports and exports use the stored payroll result instead of silently recalculating it later.":
    "Laporan dan ekspor memakai hasil payroll yang tersimpan, bukan menghitung ulang diam-diam di kemudian hari.",
  "Formulas depend on each other, and tax can change the gross-up bracket.": "Formula saling bergantung, dan pajak bisa mengubah golongan gross-up.",
  "A wrong order or a hidden recalculation changes money quietly.": "Urutan yang salah atau perhitungan ulang tersembunyi bisa mengubah angka uang tanpa disadari.",
  "Sort dependencies, iterate the tax allowance, round by rule.": "Urutkan dependensi, hitung tunjangan pajak secara iteratif, bulatkan sesuai aturan.",
  "Persist components with their context, so every amount can be explained.": "Simpan komponen beserta konteksnya, agar setiap angka bisa dijelaskan.",
  "Performance processing": "Pemrosesan kinerja",
  "Why PostgreSQL jobs instead of RabbitMQ?": "Mengapa job di PostgreSQL, bukan RabbitMQ?",
  "Repeated changes for one employee and period must merge into the latest requested calculation, while results and delivery state remain traceable.":
    "Perubahan berulang untuk satu karyawan dan periode harus digabung menjadi perhitungan terbaru yang diminta, sementara hasil dan status pengirimannya tetap bisa ditelusuri.",
  "Keep versioned jobs in PostgreSQL, claim batches with SKIP LOCKED, and save each calculated result with its outbox entry in one SQL statement.":
    "Simpan job berversi di PostgreSQL, ambil batch dengan SKIP LOCKED, dan simpan setiap hasil perhitungan beserta entri outbox-nya dalam satu statement SQL.",
  "A broker could distribute messages, but would not replace the calculation state or the result-to-outbox consistency boundary. Queue age and delivery failures remain visible in metrics.":
    "Broker bisa mendistribusikan pesan, tetapi tidak bisa menggantikan state perhitungan atau batas konsistensi antara hasil dan outbox. Umur antrean dan kegagalan pengiriman tetap terlihat di metrik.",
  "Ten changes for one employee should mean one calculation, not ten.": "Sepuluh perubahan untuk satu karyawan seharusnya berarti satu perhitungan, bukan sepuluh.",
  "A broker moves messages but keeps no calculation state.": "Broker memindahkan pesan, tetapi tidak menyimpan state perhitungan.",
  "Versioned jobs in PostgreSQL, claimed with SKIP LOCKED.": "Job berversi di PostgreSQL, diambil dengan SKIP LOCKED.",
  "Result and outbox saved in one statement: no lost or phantom delivery.": "Hasil dan outbox disimpan dalam satu statement: tidak ada pengiriman yang hilang atau muncul tanpa data.",
  "Cross-service consistency": "Konsistensi lintas layanan",
  "The details behind a reliable HR workflow.": "Detail di balik alur kerja HR yang andal.",
  "Several smaller decisions matter as much as the headline features: who owns a rule, what happens on retry, and how an administrator investigates an exception.":
    "Beberapa keputusan kecil sama pentingnya dengan fitur utama: siapa pemilik sebuah aturan, apa yang terjadi saat retry, dan bagaimana administrator menelusuri sebuah pengecualian.",
  "Trust at the service boundary": "Kepercayaan di batas layanan",
  "The gateway introspects sessions, enriches identity context, asks Master Service for menu-level RBAC decisions, and signs upstream requests. Rate limits, timeouts, upload limits, and a circuit breaker guard traffic when dependencies degrade.":
    "Gateway memeriksa sesi, melengkapi konteks identitas, meminta keputusan RBAC tingkat menu ke Master Service, dan menandatangani request ke layanan berikutnya. Rate limit, timeout, batas upload, dan circuit breaker menjaga lalu lintas saat dependensi terganggu.",
  "Employee history with effective dates": "Riwayat karyawan dengan tanggal berlaku",
  "Master Service records career transitions with effective dates and history. Employment endings and reinstatements publish events that can trigger performance recalculation in Transaction Service.":
    "Master Service mencatat transisi karier beserta tanggal berlaku dan riwayatnya. Berakhirnya masa kerja dan pengaktifan kembali menerbitkan event yang dapat memicu perhitungan ulang kinerja di Transaction Service.",
  "Bulk operations with a review step": "Operasi massal dengan tahap peninjauan",
  "Employee and HR reference imports use templates, row validation, and confirmation. Attendance, PAYFIELD, and payroll component uploads expose per-row outcomes and async progress so an uploaded file is not mistaken for a fully applied change.":
    "Impor data karyawan dan referensi HR memakai template, validasi per baris, dan konfirmasi. Upload absensi, PAYFIELD, dan komponen payroll menampilkan hasil per baris dan progres asinkron, sehingga file yang sudah diunggah tidak dikira sudah sepenuhnya diterapkan.",
  "Evidence in production": "Bukti di production",
  "I built a provisioned Grafana, Prometheus, Loki, and Alloy stack with service and host metrics, clock and payroll panels, searchable logs, and alerts for availability, a 5xx rate above 5%, p95 latency above 2 seconds, and disk capacity. Eleven dashboards are provisioned from JSON, and a propagated request ID connects one request across services in Loki. Performance panels track ready jobs, oldest queue age, version lag, worker cycles, delivery outcomes, and calculation-to-delivery latency.":
    "Saya membangun stack Grafana, Prometheus, Loki, dan Alloy yang terprovisi otomatis, dengan metrik layanan dan host, panel absensi dan payroll, log yang bisa dicari, serta peringatan untuk ketersediaan, tingkat error 5xx di atas 5%, latensi p95 di atas 2 detik, dan kapasitas disk. Sebelas dashboard diprovisi dari JSON, dan request ID yang diteruskan menghubungkan satu request di seluruh layanan di Loki. Panel kinerja memantau job yang siap, umur antrean tertua, keterlambatan versi, siklus worker, hasil pengiriman, dan latensi dari perhitungan hingga pengiriman.",
  "Conventions that keep four services readable.": "Konvensi yang menjaga empat layanan tetap mudah dibaca.",
  "I gave the services one structure and one set of rules, so a change in one domain looks familiar in the others.":
    "Saya memberi semua layanan satu struktur dan satu set aturan, sehingga perubahan di satu domain terasa familier di domain lainnya.",
  "Clean architecture": "Clean architecture",
  "Domain, application, presentation, and infrastructure layers in every service; one use case per file and no interface that has only one implementation.":
    "Lapisan domain, application, presentation, dan infrastructure di setiap layanan; satu use case per file dan tidak ada interface yang hanya punya satu implementasi.",
  "Service-owned data": "Data milik masing-masing layanan",
  "Each service has its own PostgreSQL database and module. Cross-service data moves through internal APIs, never direct queries.":
    "Setiap layanan punya database PostgreSQL dan modulnya sendiri. Data lintas layanan berpindah melalui API internal, tidak pernah lewat query langsung.",
  "Safe writes": "Penulisan yang aman",
  "Every create, update, and delete runs inside a transaction helper that rolls back on error; soft delete is the default, with hard delete reserved for deliberate, guarded cases.":
    "Setiap create, update, dan delete berjalan di dalam helper transaksi yang otomatis rollback saat terjadi error; soft delete menjadi default, sedangkan hard delete hanya untuk kasus yang disengaja dan dijaga.",
  "Repeatable changes": "Perubahan yang bisa diulang",
  "golang-migrate up/down migrations, generated Swagger aggregated at the gateway, race-detector tests, and a pull request checklist.":
    "Migrasi up/down dengan golang-migrate, Swagger yang dihasilkan otomatis dan digabungkan di gateway, test dengan race detector, dan checklist untuk pull request.",
  "The work spans security, business correctness, mobile resilience, and the tools needed to understand a running system.":
    "Pekerjaannya mencakup keamanan, ketepatan bisnis, ketahanan aplikasi mobile, dan tools untuk memahami sistem yang sedang berjalan.",
  "Gateway steps": "Tahapan gateway",
  "Approval route and balance": "Alur persetujuan dan saldo",
  "Explore service responsibilities": "Lihat tanggung jawab setiap layanan",
};
