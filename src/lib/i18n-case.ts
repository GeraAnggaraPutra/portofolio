// Indonesian copy for the UNARA People case study, keyed by the exact English string.
export const idCase: Record<string, string> = {
  "Back to selected work": "Kembali ke karya pilihan",
  "Gera Anggara Putra / Case study": "Gera Anggara Putra / Studi kasus",
  "Flagship backend project · Multi-company HRIS": "Proyek backend utama · HRIS multi-perusahaan",
  "An HR platform where policy, daily operations, and payroll outcomes must stay consistent across company boundaries.":
    "Platform HR untuk banyak perusahaan sekaligus, di mana kebijakan, operasional harian, dan hasil payroll harus selalu sinkron.",
  "I designed, built, and integrated the API Gateway, Master Service, Transaction Service, Report Service, and observability stack. My work spans the approval lifecycle, online and offline attendance, patrol from setup to field evidence, payroll accuracy, data import/export, access control, reporting, and production visibility.":
    "Saya merancang, membangun, dan menghubungkan API Gateway, Master Service, Transaction Service, Report Service, serta sistem monitoring-nya. Cakupannya luas: alur persetujuan, absensi online dan offline, patroli dari pengaturan sampai bukti di lapangan, akurasi payroll, impor/ekspor data, hak akses, laporan, hingga pemantauan di production.",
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
    "Gateway menjadi satu-satunya pintu masuk dari luar. Master Service menyimpan aturan dan data referensi, Transaction Service mengurus semua transaksi dan hasilnya, Report Service menyiapkan data laporan dan slip gaji, sementara sistem monitoring mengawasi semuanya.",
  "Trust and traffic": "Kepercayaan dan lalu lintas",
  "A Go reverse proxy routes requests by longest prefix, validates sessions through Master Service, checks menu permissions, and signs requests sent upstream.":
    "Reverse proxy berbasis Go yang mengarahkan request ke layanan yang tepat, memvalidasi sesi lewat Master Service, mengecek hak akses menu, lalu menandatangani setiap request yang diteruskan.",
  "Rules and reference data": "Aturan dan data referensi",
  "The source of truth for companies, employees and dated career transitions, organization, shifts, approval flows, payroll definitions, patrol setup, and leave balances.":
    "Sumber data utama untuk perusahaan, karyawan dan riwayat kariernya, struktur organisasi, shift, alur persetujuan, pengaturan payroll, patroli, dan saldo cuti.",
  "Transactional workflows": "Alur kerja transaksional",
  "Runs attendance, leave, WFH, overtime, work permit and correction requests, approvals, patrol, payroll, and performance calculation using Master Service rules.":
    "Menjalankan absensi, pengajuan cuti, WFH, lembur, izin, dan koreksi absensi, beserta persetujuannya, patroli, payroll, dan perhitungan kinerja, semuanya mengikuti aturan dari Master Service.",
  "Read models and documents": "Read model dan dokumen",
  "Stores performance results and published payslip snapshots in its own database. Serves dashboards, reports, and payslip documents.":
    "Menyimpan hasil kinerja dan slip gaji yang sudah terbit di database-nya sendiri, lalu menyajikannya sebagai dashboard, laporan, dan dokumen slip gaji.",
  "Operational evidence": "Bukti operasional",
  "Prometheus metrics, Grafana dashboards, Loki logs, Alloy collection, and alerts support investigation across the services.":
    "Metrik Prometheus, dashboard Grafana, log di Loki, pengumpulan data dengan Alloy, dan alert otomatis membantu tim menelusuri masalah di semua layanan.",
  "Client → API Gateway → domain service · Master outbox → Transaction inbox → recalculation job → result + outbox → Report read model · metrics and logs → observability":
    "Klien → API Gateway → layanan domain · outbox Master → inbox Transaction → job perhitungan ulang → hasil + outbox → read model Report · metrik dan log → observability",
  "Security and tenancy": "Keamanan dan tenancy",
  "Every request proves where it came from.": "Setiap request wajib membuktikan asalnya.",
  "I built the gateway as the only way into the system. Trust is established once at the edge, carried as signed context, and enforced again in every company-scoped query.":
    "Gateway saya bangun sebagai satu-satunya jalan masuk ke sistem. Identitas pengguna diverifikasi sekali di depan, dibawa ke layanan lain dalam bentuk data yang ditandatangani, lalu dicek lagi di setiap query per perusahaan.",
  "Identity is injected, never trusted": "Identitas diberikan gateway, bukan dari klien",
  "The gateway strips any identity headers a client sends, introspects the session with Master Service under a short timeout, then injects user, company, session, and employee context. Upstream services rely on that context instead of re-validating tokens.":
    "Gateway membuang semua header identitas yang dikirim dari klien, mengecek sesi ke Master Service dengan batas waktu singkat, lalu menambahkan data pengguna, perusahaan, sesi, dan karyawan yang valid. Layanan lain cukup memakai data ini tanpa perlu mengecek token ulang.",
  "Signed, replay-resistant service calls": "Panggilan antarlayanan yang ditandatangani dan tahan replay",
  "Every upstream request carries an HMAC-SHA256 signature over method, path, timestamp, and a random nonce, so services reject requests that bypass the gateway or replay an old one. Internal endpoints additionally require an internal API key, and the gateway refuses to start without its secret.":
    "Setiap request dari gateway membawa tanda tangan HMAC-SHA256 yang dibuat dari method, path, waktu, dan kode acak. Jadi layanan akan menolak request yang tidak lewat gateway atau request lama yang dikirim ulang. Endpoint internal juga butuh API key khusus, dan gateway tidak mau berjalan kalau secret-nya belum diatur.",
  "Revocable sessions, not stateless JWTs": "Sesi yang bisa dicabut kapan saja, bukan JWT stateless",
  "Sessions live in Master Service, so logout and access removal take effect immediately. Login issues access and refresh tokens; password recovery uses OTP, onboarding uses invitations, and administrators sign in through a separate flow.":
    "Sesi disimpan di Master Service, jadi saat pengguna logout atau aksesnya dicabut, efeknya langsung terasa. Login menghasilkan access token dan refresh token, lupa kata sandi memakai OTP, karyawan baru bergabung lewat undangan, dan admin punya alur login sendiri.",
  "Tenancy enforced in every query": "Tenancy ditegakkan di setiap query",
  "Company scope comes only from the gateway's company header, never from a request body, and every repository filters by it. One user can work across several companies through explicit company access, while each company's data stays isolated.":
    "Data perusahaan mana yang boleh diakses hanya ditentukan oleh gateway, bukan dari isi request, dan setiap query selalu difilter berdasarkan itu. Satu pengguna bisa bekerja di beberapa perusahaan kalau diberi akses, tapi data tiap perusahaan tetap terpisah dengan aman.",
  "Traffic that degrades gracefully": "Tetap stabil saat trafik bermasalah",
  "A two-layer token bucket limits per client IP (using the trusted right-most forwarded address) and per user. Per-upstream circuit breakers, proxy timeouts, upload limits, and a connection pool keep one slow dependency from taking the gateway down with it.":
    "Rate limit dua lapis membatasi jumlah request per alamat IP dan per pengguna. Circuit breaker, timeout, batas ukuran upload, dan connection pool memastikan satu layanan yang lambat tidak ikut membuat gateway tumbang.",
  "Files through short-lived URLs": "File melalui URL berumur pendek",
  "Services stay stateless with no local disk. Clients receive signed URLs that expire in minutes, uploads go through presigned PUT or server-side multipart, and the database stores paths, never URLs. Exports land in a temporary location and are promoted only on success, so a failed job never exposes a corrupt file.":
    "Layanan tidak menyimpan file di disk lokal. Klien mendapat link file yang kedaluwarsa dalam beberapa menit, upload dilakukan lewat presigned URL, dan database hanya menyimpan path-nya. File ekspor disimpan sementara dulu dan baru dipindahkan kalau prosesnya berhasil, jadi pengguna tidak akan pernah mengunduh file yang rusak.",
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
    "Hak akses diatur per peran dalam bentuk pasangan menu dan aksi. Gateway mengeceknya sebelum meneruskan request, aplikasi web menyusun menu samping dari aturan yang sama, dan Report Service punya level akses terpisah untuk melihat dan mengekspor data.",
  "Requests and approvals": "Pengajuan dan persetujuan",
  "A request is more than a status change.": "Pengajuan bukan sekadar ganti status.",
  "I built the workflows that connect employee requests, configured approvers, company boundaries, attendance, and leave balances. Master Service defines who may decide; Transaction Service records each request and action.":
    "Saya membangun alur yang menghubungkan pengajuan karyawan, penyetuju, batas antarperusahaan, absensi, dan saldo cuti. Master Service menentukan siapa yang berhak menyetujui, sementara Transaction Service mencatat setiap pengajuan dan tindakannya.",
  "Request types": "Jenis pengajuan",
  "Leave": "Cuti",
  "Overtime": "Lembur",
  "Work permit": "Izin kerja",
  "Attendance correction": "Koreksi absensi",
  "Configure the route": "Atur alurnya",
  "Master Service defines approval levels, eligible approvers, and scope. Transaction Service resolves the applicable flow when a request is submitted.":
    "Master Service mengatur tingkat persetujuan, siapa saja penyetujunya, dan cakupannya. Saat pengajuan dikirim, Transaction Service memilih alur yang sesuai.",
  "Submit the request": "Kirim pengajuan",
  "Employees can draft and submit leave, overtime, WFH, work permit, or attendance correction requests. Transaction Service stores the request and its approval steps.":
    "Karyawan bisa menyimpan draf lalu mengirim pengajuan cuti, lembur, WFH, izin, atau koreksi absensi. Transaction Service menyimpan pengajuan itu beserta tahapan persetujuannya.",
  "Act at the right level": "Bertindak di tingkat yang tepat",
  "The approver is checked against the request's assigned step. Approve, reject, and revision actions move the request through its lifecycle; supported approval lists also offer batch actions.":
    "Sistem memastikan hanya penyetuju di tahap yang tepat yang bisa bertindak. Setujui, tolak, atau minta revisi akan memindahkan pengajuan ke tahap berikutnya, dan beberapa daftar persetujuan mendukung aksi sekaligus untuk banyak pengajuan.",
  "Apply the outcome": "Terapkan hasilnya",
  "For leave, submission holds balance, final approval commits it and updates eligible attendance days, while rejection or cancellation releases it. The next approver or employee is notified as appropriate.":
    "Untuk cuti, saldo langsung ditahan saat pengajuan dikirim, benar-benar dipotong saat disetujui di tahap akhir, dan dikembalikan kalau ditolak atau dibatalkan. Penyetuju berikutnya atau karyawan yang bersangkutan langsung mendapat notifikasi.",
  "The request owns its company context": "Pengajuan membawa konteks perusahaannya sendiri",
  "An approver can belong to another company. Identity is checked against the assigned approval step, while leave and attendance changes use the request's company.":
    "Penyetuju bisa saja berasal dari perusahaan lain. Identitasnya dicek sesuai tahap persetujuan, sementara perubahan cuti dan absensi tetap tercatat di perusahaan si pengaju.",
  "Leave balance follows the decision": "Saldo cuti mengikuti keputusan",
  "Master Service keeps the balance ledger: submitted days are held, final approval commits them, rejection or cancellation releases them, and revisions adjust the allocation. The hold, commit, and release protocol spans two services, so a balance cannot be booked twice.":
    "Master Service mencatat setiap pergerakan saldo cuti: ditahan saat diajukan, dipotong saat disetujui, dikembalikan saat ditolak atau dibatalkan, dan disesuaikan saat direvisi. Mekanisme ini berjalan di dua layanan, sehingga saldo yang sama tidak mungkin terpakai dua kali.",
  "Approval flows are configured per company and request type, with levels resolved by position, specific employee, or company scope. Drafts stay private to the employee, submitted requests can be cancelled until a decision, and HR sees every request type in one submission view with export.":
    "Alur persetujuan diatur per perusahaan dan jenis pengajuan, dengan penyetuju berdasarkan jabatan, karyawan tertentu, atau cakupan perusahaan. Draf hanya bisa dilihat pemiliknya, pengajuan bisa dibatalkan selama belum diputuskan, dan HR bisa melihat semua jenis pengajuan di satu halaman lengkap dengan ekspor.",
  "Problem": "Masalah",
  "Payroll and attendance workflows can fail halfway or silently duplicate when consistency is not designed in from the start.":
    "Proses payroll dan absensi bisa gagal di tengah jalan atau tercatat dobel tanpa ketahuan kalau konsistensi datanya tidak dirancang sejak awal.",
  "Implementation": "Implementasi",
  "Built and integrated the API Gateway, Master Service, Transaction Service, Report Service, and observability stack, with clear ownership of policy, transactions, and reporting data.":
    "Membangun dan menghubungkan API Gateway, Master Service, Transaction Service, Report Service, dan sistem monitoring, dengan pembagian tugas yang jelas untuk kebijakan, transaksi, dan data laporan.",
  "Delivered": "Hasil",
  "Connected domain ownership, online and offline attendance, approvals, patrol sync, payroll, reporting read models, and traceable operations across four services.":
    "Empat layanan yang saling terhubung: absensi online dan offline, persetujuan, sinkronisasi patroli, payroll, laporan, dan operasional yang bisa ditelusuri.",
  "Interactive demo · Sample data": "Demo interaktif · Data contoh",
  "One request. Every decision matters.": "Satu pengajuan, setiap keputusan berdampak.",
  "Step into both sides of a leave request. See what happens to approvals, reserved days, and attendance.":
    "Coba jadi karyawan sekaligus atasan dalam satu pengajuan cuti. Lihat apa yang terjadi pada persetujuan, saldo cuti, dan absensinya.",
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
    "Ini simulasi lokal dari alur cuti yang asli, bukan sistem HR yang sedang berjalan. Dua penyetuju dan saldo 12 hari hanyalah contoh. Di sini hari kerja dihitung Senin sampai Jumat, sedangkan di production mengikuti jadwal karyawan, hari OFF, dan aturan yang berlaku. Demo ini mencakup pengajuan, persetujuan bertahap, revisi, dan pembatalan.",
  "Interactive architecture · Source-informed simulation": "Arsitektur interaktif · Simulasi berdasarkan kode sumber",
  "Follow the work. Understand the boundaries.": "Ikuti alurnya, pahami batasnya.",
  "Select a service to explore its ownership, or walk through an operational change and its asynchronous reporting path.":
    "Pilih salah satu layanan untuk melihat tugasnya, atau ikuti bagaimana satu perubahan data mengalir sampai ke laporan.",
  "Solid: HTTP / local work · Dashed: telemetry": "Garis penuh: HTTP / proses lokal · Garis putus: telemetri",
  "Follow one request, step by step": "Ikuti satu request, langkah demi langkah",
  "Use the control directly below the map. The highlighted connection shows what happens at each step.":
    "Gunakan tombol di bawah peta. Garis yang menyala menunjukkan apa yang terjadi di setiap langkah.",
  "Send request": "Kirim request",
  "Start the walkthrough to send a request across the map.": "Mulai panduan untuk mengirim request melintasi peta.",
  "A simplified trace. Master is called for context; background delivery and telemetry are separate from the original HTTP request.":
    "Ini alur yang disederhanakan. Master dipanggil untuk mengambil data pendukung, sementara proses di latar belakang dan monitoring berjalan terpisah dari request utama.",
  "The public boundary": "Batas publik",
  "Routes public requests, introspects identity with Master Service, checks menu permissions, and signs upstream requests. Business calculations stay in their owning service.":
    "Menerima request dari luar, mengecek identitas ke Master Service, memeriksa hak akses, lalu menandatangani request sebelum diteruskan. Perhitungan bisnis tetap dikerjakan oleh layanan masing-masing.",
  "Why this boundary matters": "Mengapa batas ini penting",
  "One controlled entry point keeps authentication and routing consistent.": "Dengan satu pintu masuk, autentikasi dan pengaturan rute jadi konsisten.",
  "Resilience lab": "Lab ketahanan",
  "Make something go wrong.": "Coba bikin sistemnya error.",
  "Reset simulation": "Ulang simulasi",
  "01 · Duplicate inspection": "01 · Inspeksi ganda",
  "02 · Report unavailable": "02 · Report tidak tersedia",
  "Try it: send the inspection twice. Compare requests sent with inspections stored.":
    "Coba kirim inspeksi dua kali. Bandingkan jumlah request yang dikirim dengan inspeksi yang tersimpan.",
  "Two sends. One inspection.": "Dikirim dua kali, tersimpan satu kali.",
  "A mobile client may resend an inspection after losing the response. For this patrol path, Transaction looks up the existing inspection using employee context, company, and idempotency key; the database also prevents a duplicate insert.":
    "Aplikasi mobile bisa saja mengirim ulang data inspeksi karena tidak menerima balasan. Di alur patroli ini, Transaction mengecek apakah inspeksi yang sama sudah ada berdasarkan karyawan, perusahaan, dan idempotency key, dan database juga menolak data ganda.",
  "Simulated state · Not production metrics": "Status simulasi · Bukan metrik production",
  "Sample key: same-inspection / same-company": "Key contoh: same-inspection / same-company",
  "Send inspection": "Kirim inspeksi",
  "Requests sent": "Request terkirim",
  "Inspections stored": "Inspeksi tersimpan",
  "Send a sample patrol inspection to begin.": "Kirim contoh inspeksi patroli untuk memulai.",
  "Idempotency has a scope.": "Idempotensi punya batasan.",
  "This models the verified patrol inspection path, not a global guarantee for every API. The sample key is a readable label; production validates its UUID format.":
    "Simulasi ini hanya berlaku untuk alur inspeksi patroli, bukan jaminan untuk semua API. Key contoh dibuat agar mudah dibaca, sedangkan di production formatnya berupa UUID.",
  "No extra broker is needed for this check.": "Pengecekan ini tidak membutuhkan broker tambahan.",
  "The uniqueness constraint and existing-record lookup operate at the write boundary. They solve duplicate inspection creation, not message delivery.":
    "Unique constraint dan pengecekan data lama bekerja tepat saat data disimpan. Keduanya mencegah inspeksi ganda, tapi bukan untuk urusan pengiriman pesan.",
  "Local, deterministic educational simulations. Timing is controlled by you. No production requests, credentials, customer data, or infrastructure changes.":
    "Simulasi edukasi yang berjalan lokal di browser Anda. Tidak ada request ke production, data pelanggan, kredensial, atau perubahan infrastruktur.",
  "Daily operations": "Operasional harian",
  "Attendance that follows the real working day.": "Absensi yang mengikuti jam kerja sebenarnya.",
  "I built clock-in and clock-out around shift and location context, support connectivity gaps, and produce records that can be audited and used by payroll. Offline attendance follows the same business processing path when the device reconnects.":
    "Saya membangun fitur absen masuk dan pulang yang mengikuti shift dan lokasi karyawan, tetap bisa dipakai saat sinyal hilang, dan menghasilkan data yang bisa diaudit serta dipakai untuk payroll. Absensi offline diproses dengan aturan yang sama begitu perangkat kembali online.",
  "Resolve the working context": "Tentukan konteks kerja",
  "Master Service supplies the employee's current shift, schedule changes, OFF day, geolocation, and flexible-location rules before a clock action is evaluated.":
    "Sebelum absen diproses, Master Service menyediakan shift karyawan, perubahan jadwal, hari OFF, lokasi kantor, dan aturan lokasi fleksibel.",
  "Clock in, online or offline": "Clock-in, online maupun offline",
  "The normal clock flow validates time and location. For a lost connection, the app can record an event with its capture time using a scoped offline token and a signed event payload.":
    "Absen normal mengecek waktu dan lokasi. Saat koneksi hilang, aplikasi tetap bisa mencatat absen beserta waktunya menggunakan token offline khusus dan data yang ditandatangani.",
  "Sync without double counting": "Sinkronisasi tanpa perhitungan ganda",
  "On reconnect, Transaction Service checks the token, signature, event age, and employee identity; deduplicates the client event ID; then runs the shared clock processing path and keeps both capture and receipt times.":
    "Begitu online lagi, Transaction Service mengecek token, tanda tangan, umur data, dan identitas karyawan, membuang data yang dobel, lalu memprosesnya seperti absen biasa dengan menyimpan waktu absen dan waktu data diterima.",
  "The shift is fixed at clock-in": "Shift dikunci saat clock-in",
  "Clock-in reads fresh shift context, bypassing the cache, and stores the shift it used. Clock-out evaluates against that stored shift, so a schedule edit in the middle of the day cannot rewrite how the day is judged. GPS radius rules apply unless an approved WFH or a flexible-location rule says otherwise.":
    "Saat absen masuk, sistem membaca shift terbaru langsung dari sumbernya lalu menyimpannya. Absen pulang dinilai berdasarkan shift yang tersimpan itu, jadi perubahan jadwal di tengah hari tidak mengubah penilaian hari tersebut. Aturan radius GPS tetap berlaku, kecuali karyawan sedang WFH yang disetujui atau punya aturan lokasi fleksibel.",
  "From raw clocks to payroll metrics": "Dari data absensi mentah ke metrik payroll",
  "Day metrics such as TCD, TWD, and AWD respect join and end dates, holidays, OFF days, and attendance statuses; admin overrides win over raw facts.":
    "Metrik harian seperti TCD, TWD, dan AWD memperhitungkan tanggal masuk dan keluar karyawan, hari libur, hari OFF, dan status absensi. Kalau admin melakukan koreksi, koreksi itulah yang dipakai.",
  "Overtime is converted per approved day: minimum minutes, deductions, rounding with a cap, then hours, with separate rules for holidays and normal days.":
    "Lembur dihitung per hari yang disetujui: ada batas menit minimum, potongan, pembulatan dengan batas maksimal, lalu dikonversi ke jam, dengan aturan berbeda untuk hari libur dan hari biasa.",
  "Lateness and early leave are stored as TARDINESS and UNDERTIME minutes, both before and after overrides.":
    "Keterlambatan dan pulang cepat disimpan dalam menit sebagai TARDINESS dan UNDERTIME, baik sebelum maupun sesudah dikoreksi.",
  "Metrics are stored as key-value rows, so a new attendance code becomes a formula token without a schema change.":
    "Metrik disimpan dalam format key-value, jadi kode absensi baru bisa langsung dipakai di formula tanpa mengubah struktur database.",
  "Daily summaries, attendance reports, and audited corrections complete the operational flow; attendance metrics also feed payroll calculation.":
    "Ringkasan harian, laporan absensi, dan riwayat koreksi melengkapi alur operasionalnya, dan semua metrik absensi langsung dipakai untuk menghitung gaji.",
  "End-to-end ownership": "Tanggung jawab menyeluruh",
  "Patrol from setup to field evidence.": "Patroli, dari pengaturan sampai bukti di lapangan.",
  "I designed and implemented the patrol feature across master configuration, mobile inspections, offline synchronization, scheduled follow-up, and permission controls.":
    "Saya merancang dan membangun fitur patroli secara utuh: pengaturan master, inspeksi lewat aplikasi, sinkronisasi offline, pengecekan terjadwal, hingga pengaturan hak akses.",
  "Define the round": "Tentukan putaran patroli",
  "Master Service owns areas, asset checklists, QR codes, shift assignments, eligible employees, and location rules. Transaction Service takes a snapshot for the active round.":
    "Master Service menyimpan data area, checklist aset, kode QR, jadwal shift, petugas, dan aturan lokasi. Transaction Service menyalin data tersebut untuk setiap putaran patroli yang sedang berjalan.",
  "Inspect in the field": "Inspeksi di lapangan",
  "The mobile flow shows area progress, validates QR scans, and records checklists, location attempts, photos, found items, and notes. An area can be inspected more than once; its latest inspection drives the visible status.":
    "Di aplikasi, petugas bisa melihat progres per area, memindai QR, lalu mencatat checklist, lokasi, foto, temuan, dan catatan. Satu area boleh diinspeksi berkali-kali, dan status yang tampil selalu mengikuti inspeksi terakhir.",
  "Complete and reconcile": "Selesaikan dan rekonsiliasi",
  "An offline package contains the authorized round snapshot. Sync validates ownership, shift time, package expiry, and QR membership; an idempotency key prevents duplicate inspections on retries.":
    "Untuk mode offline, aplikasi mengunduh paket data putaran patroli. Saat sinkronisasi, sistem mengecek pemilik data, waktu shift, masa berlaku paket, dan kecocokan QR, sementara idempotency key mencegah inspeksi tercatat dobel saat dikirim ulang.",
  "Scheduled work marks unfinished or missed rounds only for eligible, assigned employees. Inspection results distinguish safe conditions, findings, and missing items, making the latest field evidence visible to supervisors.":
    "Proses terjadwal menandai putaran yang belum selesai atau terlewat, khusus untuk petugas yang memang ditugaskan. Hasil inspeksi dibedakan antara aman, ada temuan, dan barang hilang, sehingga supervisor selalu melihat kondisi lapangan terbaru.",
  "Performance moves from events to evidence.": "Dari perubahan data menjadi penilaian kinerja.",
  "I built a worker that maintains performance periods and recalculates affected employees in the background. Its database-backed inbox, jobs, and outbox separate calculation from delivery; payroll follows its own processing path.":
    "Saya membangun worker yang mengelola periode kinerja dan menghitung ulang nilai karyawan yang terdampak di latar belakang. Perhitungan dan pengiriman hasilnya dipisah menggunakan inbox, job, dan outbox di database, sementara payroll punya jalurnya sendiri.",
  "Capture changes": "Tangkap perubahan",
  "Master Service publishes employee changes through an outbox into Transaction Service's persistent inbox. Daily background sync keeps periods current; attendance and assignment changes also schedule recalculation.":
    "Setiap perubahan data karyawan dikirim Master Service lewat outbox ke inbox milik Transaction Service. Sinkronisasi harian menjaga periode tetap terbaru, dan perubahan absensi atau penugasan otomatis menjadwalkan perhitungan ulang.",
  "Coalesce and calculate": "Gabungkan dan hitung",
  "One database job per employee and period merges repeated changes by date range and requested version. Workers claim batches with SKIP LOCKED, calculate attendance, discipline, absence, corrections, overtime, and early arrivals, then record results or failures.":
    "Setiap karyawan per periode hanya punya satu job, jadi perubahan yang berulang digabung jadi satu. Worker mengambil pekerjaan dengan SKIP LOCKED, menghitung absensi, kedisiplinan, ketidakhadiran, koreksi, lembur, dan kedatangan lebih awal, lalu mencatat hasil atau kegagalannya.",
  "Publish a versioned result": "Terbitkan hasil berversi",
  "A single SQL statement saves each result and its delivery outbox entry. The dispatcher sends batches to Report Service through an internal API; Report accepts newer versions for dashboards and summaries. Queue and delivery metrics reveal backlog and failures.":
    "Hasil perhitungan dan antrean pengirimannya disimpan dalam satu query SQL sekaligus. Dispatcher lalu mengirimnya ke Report Service lewat API internal, dan Report hanya menerima versi yang lebih baru. Metrik antrean dan pengiriman menunjukkan kalau ada pekerjaan yang menumpuk atau gagal.",
  "Accuracy at scale": "Akurasi dalam skala besar",
  "Payroll is a process, not a sum.": "Payroll itu proses, bukan sekadar penjumlahan.",
  "The calculation path combines dated HR data, attendance, formulas, tax rules, and an auditable result. I built this flow and fixed cases that affected result accuracy, including attendance status interpretation and duplicate overtime payment.":
    "Perhitungan gaji menggabungkan data HR sesuai tanggal berlakunya, absensi, formula, dan aturan pajak, lalu menghasilkan angka yang bisa diaudit. Saya membangun alur ini dan memperbaiki kasus yang membuat hasilnya meleset, termasuk salah baca status absensi dan lembur yang terbayar dua kali.",
  "Select": "Pilih",
  "Choose the payroll period and employees; reject locked or already-running periods.": "Pilih periode dan karyawan; periode yang sudah dikunci atau sedang diproses akan ditolak.",
  "Resolve": "Tentukan",
  "Read effective-dated salary and PAYFIELD values against the pay date, plus attendance metrics and approved overrides.":
    "Ambil data gaji dan PAYFIELD yang berlaku di tanggal gajian, beserta metrik absensi dan koreksi yang sudah disetujui.",
  "Evaluate": "Evaluasi",
  "Sort component dependencies, evaluate formulas, and apply configured rounding.": "Urutkan komponen gaji sesuai ketergantungannya, hitung formulanya, lalu bulatkan sesuai pengaturan.",
  "Tax": "Pajak",
  "Calculate TER-based PPh21 with GROSS, NET gross-up, or TAX_BORNE treatment.": "Hitung PPh21 berbasis TER dengan metode GROSS, NET (gross-up), atau TAX_BORNE.",
  "Persist": "Simpan",
  "Save component-level results and the formula context as an auditable snapshot.": "Simpan hasil setiap komponen beserta konteks formulanya, supaya bisa diaudit kapan saja.",
  "Deliver": "Kirim",
  "Stream progress through SSE and inspect per-employee failures. Transaction Service retains payroll results for reports, bank files, and Coretax exports; a separate outbox publishes payslip data to Report Service.":
    "Progres ditampilkan secara langsung lewat SSE, dan kegagalan bisa dicek per karyawan. Hasil payroll disimpan untuk laporan, file transfer bank, dan ekspor Coretax, sementara data slip gaji dikirim ke Report Service lewat outbox terpisah.",
  "Inside the calculation engine": "Di dalam mesin perhitungan",
  "Exact money arithmetic": "Aritmetika uang yang presisi",
  "The formula engine evaluates with decimal arithmetic instead of floats, supports comparisons, AND/OR, IIF, DATEDIFF, and date helpers, and resolves conditional $VARIABLES by first match.":
    "Mesin formula menghitung dengan angka desimal yang presisi, bukan float. Formula bisa memakai perbandingan, AND/OR, IIF, DATEDIFF, fungsi tanggal, dan variabel bersyarat ($VARIABLES).",
  "Dependency-ordered components": "Komponen diurutkan berdasarkan dependensi",
  "Components reference each other with @CODE. A dependency graph is sorted with Kahn's algorithm before evaluation, and a cycle is rejected with an explicit error instead of producing a wrong amount.":
    "Komponen gaji bisa saling merujuk dengan @CODE. Sebelum dihitung, urutannya disusun dengan algoritma Kahn, dan kalau ada rujukan yang berputar, sistem menampilkan error yang jelas daripada menghasilkan angka yang salah.",
  "Overrides with an audit trail": "Override dengan jejak audit",
  "Per-employee overrides follow a fixed priority (fixed value, default, override formula, master formula) and every change keeps a before-and-after log.":
    "Pengaturan khusus per karyawan punya urutan prioritas yang tetap (nilai tetap, default, formula khusus, formula master), dan setiap perubahan dicatat lengkap dengan nilai sebelum dan sesudahnya.",
  "Tax mode per employee": "Metode pajak per karyawan",
  "GROSS deducts PPh21, TAX_BORNE calculates without deducting, and NET grosses up iteratively, capped at ten passes, because the allowance can move income into another TER bracket.":
    "GROSS memotong PPh21 dari gaji, TAX_BORNE menghitung pajak tanpa memotong gaji, dan NET menghitung tunjangan pajak berulang kali (maksimal sepuluh kali) karena tunjangan itu bisa menggeser penghasilan ke golongan TER lain.",
  "One run per period": "Satu proses per periode",
  "A second process request for a running period returns 409. Employees are processed independently, so one failure is recorded and retried without stopping the rest.":
    "Kalau periode yang sama diproses dua kali, request kedua ditolak dengan kode 409. Setiap karyawan diproses terpisah, jadi satu kegagalan tidak menghentikan karyawan lainnya dan bisa diulang belakangan.",
  "Missing data is a failure, not zero": "Data kosong dianggap gagal, bukan nol",
  "An employee without attendance results fails visibly. Results are upserted per cycle with formula context, attendance breakdown, PTKP, TER category, and rate stored as a snapshot.":
    "Karyawan yang belum punya data absensi akan ditandai gagal dengan jelas, bukan dianggap nol. Hasilnya disimpan per siklus beserta konteks formula, rincian absensi, PTKP, kategori TER, dan tarif pajaknya.",
  "After the numbers are right": "Setelah angkanya benar",
  "Period close and the next cycle": "Tutup periode dan siklus berikutnya",
  "Closing checks that no run is active and every eligible employee has a result, then locks the cycle, advances dates by the period frequency with end-of-month handling (31 Aug becomes 30 Sep), opens the next cycle, and resets one-off overrides such as bonuses or THR.":
    "Sebelum periode ditutup, sistem memastikan tidak ada proses yang berjalan dan semua karyawan sudah punya hasil. Setelah itu siklus dikunci, tanggal digeser ke periode berikutnya dengan penanganan akhir bulan (31 Agustus menjadi 30 September), siklus baru dibuka, dan komponen sekali bayar seperti bonus atau THR di-reset.",
  "Bank transfer files": "File transfer bank",
  "A four-step flow filters, selects, previews, and exports files in BCA, BRI, and MCM formats, split per company account, with an exception report for rows that cannot be paid.":
    "Empat langkah sederhana: filter, pilih, tinjau, lalu ekspor file transfer dalam format BCA, BRI, dan MCM, dipisah per rekening perusahaan, lengkap dengan laporan untuk data yang tidak bisa dibayarkan.",
  "Coretax reporting": "Pelaporan Coretax",
  "Tax exports produce BPMP XML or Excel, use NPWP with NIK as fallback, and split files per tax location into a ZIP archive when a company reports under several employer IDs.":
    "Ekspor pajak menghasilkan BPMP dalam format XML atau Excel, memakai NPWP (atau NIK jika NPWP kosong), dan dipisah per lokasi pajak dalam satu file ZIP kalau perusahaan punya beberapa NPWP pemberi kerja.",
  "NET mode iterates the tax allowance because gross-up can move taxable income into a different TER bracket. A failed employee can be inspected and reprocessed before the period is closed.":
    "Metode NET dihitung berulang karena tunjangan pajak bisa menggeser penghasilan ke golongan TER yang berbeda. Karyawan yang gagal bisa dicek dan diproses ulang sebelum periode ditutup.",
  "Calculated once. Presented where it matters.": "Dihitung sekali, ditampilkan di mana pun dibutuhkan.",
  "I built this service to own its reporting data and document workflow. It receives published results through internal contracts and also assembles overtime reports using service APIs.":
    "Saya membangun layanan ini khusus untuk data laporan dan dokumen. Hasil perhitungan diterima lewat API internal, dan laporan lembur disusun dengan mengambil data dari layanan lain.",
  "Performance read model": "Read model kinerja",
  "Transaction Service calculates and sends performance results. Report Service stores newer result versions in its own database, then serves summaries, dashboards, performance and attendance detail, and dashboard export without recalculating performance.":
    "Transaction Service menghitung lalu mengirim hasil kinerja. Report Service menyimpan versi terbarunya, lalu menampilkannya sebagai ringkasan, dashboard, detail kinerja dan absensi, serta ekspor, tanpa perlu menghitung ulang.",
  "Payslip documents": "Dokumen slip gaji",
  "A Transaction Service outbox publishes payslip snapshots and components through an internal API. Report Service saves them, then its document worker claims available work, builds a PDF, uploads it through the storage integration, updates its status and path, and triggers a notification.":
    "Data slip gaji dikirim dari Transaction Service lewat outbox dan API internal. Report Service menyimpannya, lalu worker membuat file PDF, mengunggahnya ke storage, memperbarui statusnya, dan mengirim notifikasi ke karyawan.",
  "Reports across boundaries": "Laporan lintas layanan",
  "Overtime reporting combines employee and rule context from Master Service with overtime source data from Transaction Service through service APIs, without reading either service's database directly.":
    "Laporan lembur menggabungkan data karyawan dan aturan dari Master Service dengan data lembur dari Transaction Service lewat API, tanpa membaca database keduanya secara langsung.",
  "Payslips are available only for closed cycles and sit behind a second password that issues a short-lived token. A wrong payslip password returns 422 rather than 401, so the app does not sign the employee out. A database unique constraint prevents duplicate publication, the worker pool skips employees already published, and if a ready file is missing, the endpoint schedules regeneration and reports that the document is being recreated.":
    "Slip gaji hanya bisa dibuka untuk periode yang sudah ditutup dan dilindungi kata sandi tambahan. Kalau kata sandinya salah, sistem membalas 422, bukan 401, supaya karyawan tidak ikut ter-logout. Database mencegah slip terbit dua kali, worker melewati karyawan yang sudah selesai, dan kalau file-nya hilang, sistem otomatis membuat ulang dan memberi tahu bahwa dokumen sedang disiapkan.",
  "Around the core workflows": "Di sekitar alur kerja utama",
  "The records that make HR decisions defensible.": "Data yang membuat setiap keputusan HR bisa dipertanggungjawabkan.",
  "I also built the employee history, contract, and notification flows that connect the daily workflows to the people they affect.":
    "Saya juga membangun fitur riwayat karyawan, kontrak, dan notifikasi, yang menghubungkan proses sehari-hari dengan karyawan yang terdampak.",
  "Career history with effective dates": "Riwayat karier dengan tanggal berlaku",
  "Promotions, transfers, status changes, and resignations are recorded as career transitions, individually or by bulk upload, instead of editing an employee's department in place.":
    "Promosi, mutasi, perubahan status, dan pengunduran diri dicatat sebagai riwayat karier, baik satu per satu maupun lewat upload massal, bukan dengan menimpa data lama.",
  "Contracts and offboarding": "Kontrak dan offboarding",
  "Contract PDFs are generated from templates with placeholders, expiring contracts are reported and notified to HR, and offboarding uses a pay-through date. Employees are deactivated, never hard-deleted.":
    "Kontrak dibuat otomatis dalam bentuk PDF dari template, HR mendapat pengingat untuk kontrak yang akan habis, dan proses offboarding memakai tanggal akhir gaji. Data karyawan hanya dinonaktifkan, tidak pernah dihapus permanen.",
  "Notifications that lead somewhere": "Notifikasi yang mengarah ke tujuan",
  "Push notifications through FCM, an in-app inbox with unread badges and deep links, and email for invitations, OTP, and resets. A device registers for push when the user signs in on it.":
    "Push notification lewat FCM, kotak masuk di aplikasi dengan penanda belum dibaca dan link langsung ke halaman terkait, serta email untuk undangan, OTP, dan reset kata sandi. Perangkat otomatis terdaftar saat pengguna login.",
  "Debugging story": "Cerita debugging",
  "When a large export stopped halfway.": "Ketika ekspor data besar berhenti di tengah jalan.",
  "Large exports and payroll progress stream over SSE through the gateway I built. Long streams were being cut off mid-response, although the upstream service was still working.":
    "Ekspor data besar dan progres payroll dikirim secara streaming (SSE) melewati gateway yang saya bangun. Masalahnya, stream yang lama selalu terputus di tengah jalan, padahal layanan di belakangnya masih bekerja.",
  "Symptom": "Gejala",
  "Exports covering tens of thousands of attendance records take more than a minute. Streams through the gateway ended early, and users received an incomplete download or a stalled progress bar.":
    "Ekspor puluhan ribu data absensi butuh lebih dari satu menit. Stream lewat gateway berhenti terlalu cepat, sehingga pengguna mendapat file yang tidak lengkap atau progress bar yang macet.",
  "Cause": "Penyebab",
  "The HTTP server's write timeout applies to the whole response. For a stream that legitimately runs longer than the timeout, Go closed the connection mid-stream.":
    "Write timeout di server HTTP berlaku untuk seluruh respons. Jadi untuk stream yang memang butuh waktu lebih lama, Go langsung memutus koneksi di tengah jalan.",
  "Fix": "Solusi",
  "Only for GET stream and download paths, the gateway clears the write deadline through http.ResponseController. The logging wrapper implements Unwrap() so the controller still reaches the real connection; every other route keeps its timeout.":
    "Khusus untuk route streaming dan unduhan, gateway menghapus batas waktu tersebut lewat http.ResponseController. Wrapper logging juga saya tambahkan Unwrap() agar bisa menjangkau koneksi aslinya, sementara route lain tetap memakai timeout seperti biasa.",
  "Engineering decisions": "Keputusan engineering",
  "What the implementation had to get right.": "Hal-hal yang harus benar sejak awal.",
  "These choices connect the architecture to the real constraints of multi-company HR workflows: changing policy, unreliable connections, and results that must be explainable.":
    "Keputusan-keputusan ini lahir dari tantangan nyata HR multi-perusahaan: kebijakan yang sering berubah, koneksi yang tidak selalu stabil, dan hasil yang harus bisa dijelaskan.",
  "Domain ownership": "Kepemilikan domain",
  "Keep policy in one place.": "Kebijakan cukup disimpan di satu tempat.",
  "Constraint": "Batasan",
  "An employee's shift, location rules, approval route, and company context can change. A transaction needs the rules effective for that decision.":
    "Shift, aturan lokasi, alur persetujuan, dan perusahaan karyawan bisa berubah sewaktu-waktu. Setiap transaksi harus memakai aturan yang berlaku saat itu.",
  "Decision": "Keputusan",
  "Master Service owns policy and reference data. Transaction Service requests that context and stores the event or result it produces.":
    "Master Service memegang kebijakan dan data referensi. Transaction Service cukup meminta data itu saat dibutuhkan, lalu menyimpan hasil transaksinya.",
  "Why it matters": "Mengapa ini penting",
  "Operational records do not depend on a second, drifting copy of HR policy.": "Data operasional tidak bergantung pada salinan kebijakan yang bisa berbeda dengan aslinya.",
  "Shift, location, approver, and company can all change after setup.": "Shift, lokasi, penyetuju, dan perusahaan bisa berubah setelah diatur.",
  "Copying policy into Transaction Service would drift silently.": "Menyalin kebijakan ke Transaction Service akan membuatnya berbeda tanpa disadari.",
  "So Transaction asks Master for the rules in effect at decision time.": "Jadi Transaction meminta aturan yang berlaku ke Master saat keputusan dibuat.",
  "And stores only the event or result it produced.": "Dan hanya menyimpan event atau hasil yang dihasilkannya.",
  "Offline attendance": "Absensi offline",
  "Reconnect without rewriting the rules.": "Kembali online tanpa mengubah aturan.",
  "A clock event may arrive after capture, out of network order, or more than once after a retry.":
    "Data absen bisa datang terlambat, tidak berurutan, atau terkirim lebih dari sekali.",
  "Use a scoped offline token, signed event data, time and identity checks, and a client event ID. Valid events enter the shared clock processing path.":
    "Gunakan token offline khusus, data yang ditandatangani, pengecekan waktu dan identitas, serta ID unik dari aplikasi. Data yang valid lalu diproses seperti absen biasa.",
  "The system preserves when the action happened and when it was received, while rejecting duplicate submissions.":
    "Sistem tetap mencatat kapan absen dilakukan dan kapan diterima, sambil menolak data yang dobel.",
  "A device can reconnect late, out of order, or retry the same event.": "Perangkat bisa terhubung kembali terlambat, tidak berurutan, atau mengulang event yang sama.",
  "A separate offline rule path would be a second source of truth.": "Jalur aturan offline yang terpisah akan menjadi sumber kebenaran kedua.",
  "Sign the event, scope the token, check age and identity.": "Tandatangani event, batasi cakupan token, periksa umur dan identitasnya.",
  "Deduplicate by client event ID, then reuse the normal clock path.": "Hapus duplikat berdasarkan client event ID, lalu gunakan jalur absensi yang normal.",
  "Payroll accuracy": "Akurasi payroll",
  "Make the result explainable.": "Setiap angka harus bisa dijelaskan.",
  "Effective-dated pay, attendance, dependent formulas, tax modes, and partial failures all affect the final amount.":
    "Gaji sesuai tanggal berlaku, absensi, formula yang saling terkait, metode pajak, dan kegagalan sebagian, semuanya memengaruhi angka akhir.",
  "Order formula dependencies, save calculated components and context as a snapshot, expose progress, and allow failed employees to be retried.":
    "Urutkan formula sesuai ketergantungannya, simpan setiap komponen beserta konteksnya, tampilkan progresnya, dan izinkan karyawan yang gagal untuk diproses ulang.",
  "Reports and exports use the stored payroll result instead of silently recalculating it later.":
    "Laporan dan ekspor memakai hasil payroll yang sudah tersimpan, bukan menghitung ulang diam-diam.",
  "Formulas depend on each other, and tax can change the gross-up bracket.": "Formula saling bergantung, dan pajak bisa mengubah golongan gross-up.",
  "A wrong order or a hidden recalculation changes money quietly.": "Urutan yang salah atau perhitungan ulang tersembunyi bisa mengubah angka uang tanpa disadari.",
  "Sort dependencies, iterate the tax allowance, round by rule.": "Urutkan dependensi, hitung tunjangan pajak secara iteratif, bulatkan sesuai aturan.",
  "Persist components with their context, so every amount can be explained.": "Simpan komponen beserta konteksnya, agar setiap angka bisa dijelaskan.",
  "Performance processing": "Pemrosesan kinerja",
  "Why PostgreSQL jobs instead of RabbitMQ?": "Mengapa job di PostgreSQL, bukan RabbitMQ?",
  "Repeated changes for one employee and period must merge into the latest requested calculation, while results and delivery state remain traceable.":
    "Perubahan berulang untuk karyawan dan periode yang sama harus digabung jadi satu perhitungan terbaru, dan hasil serta status pengirimannya tetap bisa dilacak.",
  "Keep versioned jobs in PostgreSQL, claim batches with SKIP LOCKED, and save each calculated result with its outbox entry in one SQL statement.":
    "Simpan job beserta versinya di PostgreSQL, ambil dengan SKIP LOCKED, lalu simpan hasil dan antrean pengirimannya dalam satu query SQL.",
  "A broker could distribute messages, but would not replace the calculation state or the result-to-outbox consistency boundary. Queue age and delivery failures remain visible in metrics.":
    "Message broker memang bisa mengirim pesan, tapi tidak bisa menggantikan penyimpanan state perhitungan maupun konsistensi antara hasil dan antreannya. Umur antrean dan kegagalan pengiriman tetap terpantau lewat metrik.",
  "Ten changes for one employee should mean one calculation, not ten.": "Sepuluh perubahan untuk satu karyawan seharusnya berarti satu perhitungan, bukan sepuluh.",
  "A broker moves messages but keeps no calculation state.": "Broker memindahkan pesan, tetapi tidak menyimpan state perhitungan.",
  "Versioned jobs in PostgreSQL, claimed with SKIP LOCKED.": "Job berversi di PostgreSQL, diambil dengan SKIP LOCKED.",
  "Result and outbox saved in one statement: no lost or phantom delivery.": "Hasil dan outbox disimpan dalam satu statement: tidak ada pengiriman yang hilang atau muncul tanpa data.",
  "Cross-service consistency": "Konsistensi lintas layanan",
  "The details behind a reliable HR workflow.": "Detail kecil di balik alur HR yang andal.",
  "Several smaller decisions matter as much as the headline features: who owns a rule, what happens on retry, and how an administrator investigates an exception.":
    "Keputusan-keputusan kecil ini sama pentingnya dengan fitur utamanya: siapa pemilik sebuah aturan, apa yang terjadi saat request diulang, dan bagaimana admin menelusuri masalah.",
  "Trust at the service boundary": "Kepercayaan di batas layanan",
  "The gateway introspects sessions, enriches identity context, asks Master Service for menu-level RBAC decisions, and signs upstream requests. Rate limits, timeouts, upload limits, and a circuit breaker guard traffic when dependencies degrade.":
    "Gateway mengecek sesi, melengkapi data identitas, menanyakan hak akses menu ke Master Service, lalu menandatangani request. Rate limit, timeout, batas upload, dan circuit breaker menjaga sistem tetap stabil saat ada layanan yang bermasalah.",
  "Employee history with effective dates": "Riwayat karyawan dengan tanggal berlaku",
  "Master Service records career transitions with effective dates and history. Employment endings and reinstatements publish events that can trigger performance recalculation in Transaction Service.":
    "Master Service mencatat setiap perubahan karier lengkap dengan tanggal berlaku dan riwayatnya. Saat karyawan keluar atau aktif kembali, sistem mengirim event yang bisa memicu perhitungan ulang kinerja.",
  "Bulk operations with a review step": "Operasi massal dengan tahap peninjauan",
  "Employee and HR reference imports use templates, row validation, and confirmation. Attendance, PAYFIELD, and payroll component uploads expose per-row outcomes and async progress so an uploaded file is not mistaken for a fully applied change.":
    "Impor data karyawan dan data HR memakai template, validasi per baris, dan konfirmasi sebelum disimpan. Upload absensi, PAYFIELD, dan komponen gaji menampilkan hasil per baris dan progresnya, jadi pengguna tahu persis data mana yang sudah benar-benar diterapkan.",
  "Evidence in production": "Bukti di production",
  "I built a provisioned Grafana, Prometheus, Loki, and Alloy stack with service and host metrics, clock and payroll panels, searchable logs, and alerts for availability, a 5xx rate above 5%, p95 latency above 2 seconds, and disk capacity. Eleven dashboards are provisioned from JSON, and a propagated request ID connects one request across services in Loki. Performance panels track ready jobs, oldest queue age, version lag, worker cycles, delivery outcomes, and calculation-to-delivery latency.":
    "Saya membangun sistem monitoring dengan Grafana, Prometheus, Loki, dan Alloy: metrik layanan dan server, panel khusus absensi dan payroll, log yang bisa dicari, serta alert saat layanan mati, error 5xx di atas 5%, latensi p95 lebih dari 2 detik, atau disk hampir penuh. Ada sebelas dashboard yang dibuat dari JSON, dan setiap request punya ID yang sama di semua layanan sehingga mudah dilacak di Loki. Panel kinerja juga memantau antrean job, keterlambatan proses, siklus worker, hasil pengiriman, dan waktu dari perhitungan sampai data terkirim.",
  "Conventions that keep four services readable.": "Standar yang membuat empat layanan tetap mudah dibaca.",
  "I gave the services one structure and one set of rules, so a change in one domain looks familiar in the others.":
    "Semua layanan saya buat dengan struktur dan aturan yang sama, jadi siapa pun yang paham satu layanan akan langsung familier dengan layanan lainnya.",
  "Clean architecture": "Clean architecture",
  "Domain, application, presentation, and infrastructure layers in every service; one use case per file and no interface that has only one implementation.":
    "Setiap layanan punya lapisan domain, application, presentation, dan infrastructure; satu use case per file, dan tidak ada interface yang hanya punya satu implementasi.",
  "Service-owned data": "Data milik masing-masing layanan",
  "Each service has its own PostgreSQL database and module. Cross-service data moves through internal APIs, never direct queries.":
    "Setiap layanan punya database PostgreSQL sendiri. Kalau butuh data dari layanan lain, harus lewat API internal, tidak boleh query langsung.",
  "Safe writes": "Penulisan yang aman",
  "Every create, update, and delete runs inside a transaction helper that rolls back on error; soft delete is the default, with hard delete reserved for deliberate, guarded cases.":
    "Setiap proses tambah, ubah, dan hapus data berjalan dalam transaksi yang otomatis dibatalkan kalau ada error. Data dihapus secara soft delete, dan penghapusan permanen hanya untuk kasus tertentu yang dijaga ketat.",
  "Repeatable changes": "Perubahan yang bisa diulang",
  "golang-migrate up/down migrations, generated Swagger aggregated at the gateway, race-detector tests, and a pull request checklist.":
    "Migrasi database dengan golang-migrate, dokumentasi Swagger yang digabung di gateway, test dengan race detector, dan checklist untuk setiap pull request.",
  "The work spans security, business correctness, mobile resilience, and the tools needed to understand a running system.":
    "Pekerjaannya mencakup keamanan, ketepatan logika bisnis, ketahanan aplikasi mobile, dan alat untuk memahami sistem yang sedang berjalan.",
  "Gateway steps": "Tahapan gateway",
  "Approval route and balance": "Alur persetujuan dan saldo",
  "Explore service responsibilities": "Lihat tanggung jawab setiap layanan",
};
