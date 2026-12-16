/* Dữ liệu mẫu cho chế độ DÙNG THỬ (khi config.js chưa điền API_URL và GOOGLE_CLIENT_ID).
   Mọi thay đổi chỉ nằm trong bộ nhớ trình duyệt và mất khi tải lại trang. */
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const now = () => new Date();
  const isoDate = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hhmm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const addDays = (n) => { const d = now(); d.setDate(d.getDate() + n); return isoDate(d); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let seq = 100;
  const id = (p) => p + (++seq);

  const staff = [
    { maNV: 'NV001', hoTen: 'Anh Tuấn Anh', vaiTro: 'admin', doi: 'Ban giám đốc', kieuLuong: 'codinh', donGia: 0 },
    { maNV: 'NV002', hoTen: 'Anh Minh', vaiTro: 'tho', doi: 'Đội 2', kieuLuong: 'ngay', donGia: 450000 },
    { maNV: 'NV003', hoTen: 'Anh Tuấn', vaiTro: 'quanly', doi: 'Chỉ huy trưởng', kieuLuong: 'thang', donGia: 15000000 },
    { maNV: 'NV004', hoTen: 'Chị Lan', vaiTro: 'vanphong', doi: 'Thiết kế', kieuLuong: 'thang', donGia: 12000000 },
    { maNV: 'NV005', hoTen: 'Anh Hùng', vaiTro: 'tho', doi: 'Đội điện nước', kieuLuong: 'ngay', donGia: 420000 }
  ];
  const sites = [
    { maCT: 'CT001', tenCT: 'Nhà phố Vạn Phúc – Lô B12', diaChi: 'KĐT Vạn Phúc, TP. Thủ Đức', lat: 10.8428, lng: 106.7176, banKinh: 1000, maQR: 'TK7-CT001-DEMO' },
    { maCT: 'CT002', tenCT: 'Cải tạo nhà phố Quận 7', diaChi: 'Quận 7, TP.HCM', lat: 10.7340, lng: 106.7216, banKinh: 1000, maQR: 'TK7-CT002-DEMO' }
  ];
  const att = [];
  const tasks = [
    { maViec: 'CV1', maCT: 'CT001', tenViec: 'Trát tường tầng 2 – phòng ngủ', nguoiLam: 'NV002', hanChot: addDays(2), trangThai: 'Đang làm', tienDo: 60, anh: [] },
    { maViec: 'CV2', maCT: 'CT001', tenViec: 'Lắp ống cấp thoát nước WC tầng 3', nguoiLam: 'NV005', hanChot: addDays(3), trangThai: 'Cần làm', tienDo: 0, anh: [] },
    { maViec: 'CV3', maCT: 'CT001', tenViec: 'Nghiệm thu cốp pha sàn mái', nguoiLam: 'NV003', hanChot: addDays(0), trangThai: 'Chờ duyệt', tienDo: 90, anh: [] },
    { maViec: 'CV4', maCT: 'CT002', tenViec: 'Đục tường cũ, gia cố dầm', nguoiLam: 'NV002', hanChot: addDays(-4), trangThai: 'Xong', tienDo: 100, anh: [] }
  ];
  const diary = [
    { ngay: addDays(-1), maCT: 'CT001', nguoiViet: 'NV003', thoiTiet: 'Nắng', nhanCong: 9, noiDung: 'Lắp cốp pha sàn mái, chờ nghiệm thu.', suCo: '', anh: [] },
    { ngay: addDays(-2), maCT: 'CT001', nguoiViet: 'NV003', thoiTiet: 'Mưa lớn', nhanCong: 4, noiDung: 'Tạm dừng đổ bê tông, che phủ vật tư.', suCo: 'Mưa lớn buổi chiều', anh: [] }
  ];
  const reqs = [
    { maDX: 'DX1', ngayTao: addDays(0) + ' 07:40', maNV: 'NV002', loai: 'tam_ung', noiDung: 'Tạm ứng mua vật tư phụ', soTien: 3000000, soNgay: 0, ngayApDung: addDays(0), trangThai: 'Chờ duyệt', ghiChu: '' },
    { maDX: 'DX2', ngayTao: addDays(-1) + ' 16:20', maNV: 'NV004', loai: 'nghi_phep', noiDung: 'Nghỉ 1 ngày – việc gia đình', soTien: 0, soNgay: 1, ngayApDung: addDays(4), trangThai: 'Chờ duyệt', ghiChu: '' },
    { maDX: 'DX3', ngayTao: addDays(-1) + ' 10:05', maNV: 'NV002', loai: 'phu_cap', noiDung: 'Xăng xe chở vật tư CT002', soTien: 150000, soNgay: 0, ngayApDung: addDays(-1), maViec: 'CV4', trangThai: 'Đã duyệt', ghiChu: '' }
  ];
  const TYPES = { nghi_phep: 'Nghỉ phép', tam_ung: 'Tạm ứng', vat_tu: 'Vật tư', phu_cap: 'Phụ cấp xăng/điện thoại' };
  const byId = (id) => staff.find((s) => s.maNV === id) || {};
  const siteName = (m) => (sites.find((s) => s.maCT === m) || {}).tenCT || m;

  function userFor(role) { return role === 'admin' ? staff[0] : staff[1]; }

  function nextCheck(maNV) {
    const n = now(); const ca = n.getHours() * 60 + n.getMinutes() < 750 ? 'sang' : 'chieu';
    const mine = att.filter((r) => r.maNV === maNV && r.ngay === isoDate(n) && r.ca === ca);
    return { ca, loai: !mine.some((r) => r.loai === 'vao') ? 'vao' : (!mine.some((r) => r.loai === 'ra') ? 'ra' : 'xong') };
  }

  function payroll(u, thang) {
    const y = +thang.slice(0, 4), m = +thang.slice(5, 7);
    const dim = new Date(y, m, 0).getDate();
    const today = isoDate(now());
    let ngayChuan = 0, cong = 0, daQua = 0;
    const lich = [];
    // mẫu cố định theo mã nhân sự để số liệu ổn định
    const seed = Number(u.maNV.slice(-1));
    for (let d = 1; d <= dim; d++) {
      const ds = thang + '-' + pad(d); const dow = new Date(y, m - 1, d).getDay();
      let tt;
      if (dow === 0) tt = 'cn';
      else {
        ngayChuan++;
        if (ds > today) tt = 'sau';
        else { daQua++; const k = (d * 7 + seed) % 13; tt = k === 0 ? 'nghi' : (k === 5 ? 'nua' : 'du'); cong += tt === 'du' ? 1 : (tt === 'nua' ? 0.5 : 0); }
      }
      lich.push({ ngay: d, thu: dow, trangThai: tt });
    }
    const viPham = (seed * 3) % 8;
    const donGiaNgay = u.kieuLuong === 'ngay' ? u.donGia : (u.donGia / ngayChuan);
    let nghiQuaPhep = 0, luongChinh;
    if (u.kieuLuong === 'codinh') luongChinh = u.donGia;
    else if (u.kieuLuong === 'thang') { nghiQuaPhep = Math.max(0, daQua - cong - 1); luongChinh = u.donGia - nghiQuaPhep * donGiaNgay; }
    else luongChinh = cong * u.donGia;
    const gioTangCa = seed === 2 ? 6 : 2;
    const tienTangCa = Math.round(gioTangCa * donGiaNgay / 8 * 1.5);
    const mine = reqs.filter((r) => r.maNV === u.maNV && r.trangThai === 'Đã duyệt' && String(r.ngayApDung).startsWith(thang));
    const phuCap = mine.filter((r) => r.loai === 'phu_cap').reduce((a, r) => a + r.soTien, 0);
    const tamUng = mine.filter((r) => r.loai === 'tam_ung').reduce((a, r) => a + r.soTien, 0);
    const muc = viPham >= 7 ? 'Cho nghỉ việc' : viPham >= 5 ? 'Cảnh báo' : viPham >= 3 ? 'Nhắc nhở' : '';
    return {
      thang, maNV: u.maNV, hoTen: u.hoTen, doi: u.doi, kieuLuong: u.kieuLuong, donGia: u.donGia, donGiaNgay: Math.round(donGiaNgay),
      ngayCong: cong, ngayChuan, nghiQuaPhep, luongChinh: Math.round(luongChinh), gioTangCa, tienTangCa, phuCap, tamUng,
      soLanViPham: viPham, tienPhat: viPham * 100000, mucCanhBao: muc,
      thucNhan: Math.round(luongChinh + tienTangCa + phuCap - viPham * 100000 - tamUng),
      thongBaoNhap: muc ? `THÔNG BÁO ${muc.toUpperCase()} (BẢN NHÁP – Giám đốc duyệt trước khi gửi)\nGửi ${u.hoTen},\nTrong tháng ${thang.slice(5)}/${thang.slice(0, 4)} đã đi trễ hoặc về sớm quá 15 phút ${viPham} lần.${muc === 'Cho nghỉ việc' ? ' Công ty vẫn thanh toán đầy đủ lương các ngày đã làm.' : ' Đủ 7 lần trong tháng sẽ bị cho nghỉ việc.'}\nTHE KING 7` : '',
      lich, ngayChot: '5', ngayTra: '10'
    };
  }

  async function handle(action, d, role) {
    await wait(250);
    const u = userFor(role);
    const manager = u.vaiTro === 'admin' || u.vaiTro === 'quanly';
    const thang = isoDate(now()).slice(0, 7);
    switch (action) {
      case 'me': {
        const p = payroll(u, thang);
        return {
          user: { maNV: u.maNV, hoTen: u.hoTen, email: 'demo@gmail.com', vaiTro: u.vaiTro, doi: u.doi, kieuLuong: u.kieuLuong },
          shifts: { sangVao: '08:00', sangRa: '12:00', chieuVao: '13:00', chieuRa: '17:00', phutChoPhep: 15 },
          sites: sites.map((s) => ({ maCT: s.maCT, tenCT: s.tenCT, diaChi: s.diaChi, lat: s.lat, lng: s.lng, banKinh: s.banKinh })),
          today: { ngay: isoDate(now()), records: att.filter((r) => r.maNV === u.maNV && r.ngay === isoDate(now())), next: nextCheck(u.maNV) },
          stats: { ngayCong: p.ngayCong, viPham: p.soLanViPham, viecDangMo: tasks.filter((t) => t.nguoiLam === u.maNV && t.trangThai !== 'Xong').length },
          canManage: manager, isAdmin: u.vaiTro === 'admin',
          staff: manager ? staff.map((s) => ({ maNV: s.maNV, hoTen: s.hoTen, doi: s.doi })) : []
        };
      }
      case 'checkin': {
        const nx = nextCheck(u.maNV);
        if (nx.loai === 'xong') throw new Error('Ca này đã chấm đủ vào và ra.');
        if (d.method === 'qr') { const s = sites.find((x) => x.maCT === d.maCT); if (s && d.qr !== s.maQR) throw new Error('Mã QR không đúng với công trình ' + s.tenCT + '. (Dùng thử: mã đúng là ' + s.maQR + ')'); }
        const n = now(); const min = n.getHours() * 60 + n.getMinutes();
        const start = nx.ca === 'sang' ? 480 : 780, end = nx.ca === 'sang' ? 720 : 1020;
        const treSom = Math.max(0, nx.loai === 'vao' ? min - start : end - min);
        const viPham = n.getDay() !== 0 && treSom > 15 ? 1 : 0;
        att.push({ maNV: u.maNV, ngay: isoDate(n), gio: hhmm(n), ca: nx.ca, loai: nx.loai, maCT: d.maCT, cachCham: d.method === 'qr' ? 'QR' : 'GPS', khoangCach: 0, treSom, viPham });
        return { message: `Đã chấm công ${nx.loai === 'vao' ? 'VÀO' : 'RA'} ca ${nx.ca === 'sang' ? 'sáng' : 'chiều'} lúc ${hhmm(n)}.${viPham ? ' Ghi nhận ' + (nx.loai === 'vao' ? 'đi trễ ' : 'về sớm ') + treSom + ' phút (trừ 100.000 đ).' : ''} (Dùng thử)`, viPham };
      }
      case 'tasks.list': {
        const list = manager ? tasks : tasks.filter((t) => t.nguoiLam === u.maNV);
        const prog = sites.map((s) => { const ts = tasks.filter((t) => t.maCT === s.maCT); return { maCT: s.maCT, tenCT: s.tenCT, phanTram: ts.length ? Math.round(ts.reduce((a, t) => a + (t.trangThai === 'Xong' ? 100 : t.tienDo), 0) / ts.length) : 0 }; });
        return { tasks: list.slice().reverse().map((t) => Object.assign({}, t, { tenCT: siteName(t.maCT), tenNguoiLam: byId(t.nguoiLam).hoTen })), progress: prog };
      }
      case 'tasks.create': tasks.push({ maViec: id('CV'), maCT: d.maCT, tenViec: d.tenViec, nguoiLam: d.nguoiLam, hanChot: d.hanChot, trangThai: 'Cần làm', tienDo: 0, anh: [] }); return { ok: true };
      case 'tasks.update': {
        const t = tasks.find((x) => x.maViec === d.maViec);
        if (d.trangThai === 'Xong' && !manager) throw new Error('Chỉ quản lý mới xác nhận Xong. Hãy chọn "Chờ duyệt".');
        t.trangThai = d.trangThai; t.tienDo = d.trangThai === 'Xong' ? 100 : d.tienDo;
        (d.anh || []).forEach((a) => t.anh.push({ url: a, thumb: a }));
        return { ok: true };
      }
      case 'diary.list':
        return diary.filter((r) => !d.maCT || r.maCT === d.maCT).map((r) => Object.assign({}, r, { tenCT: siteName(r.maCT), nguoiViet: byId(r.nguoiViet).hoTen }));
      case 'diary.create':
        diary.unshift({ ngay: isoDate(now()), maCT: d.maCT, nguoiViet: u.maNV, thoiTiet: d.thoiTiet, nhanCong: d.nhanCong, noiDung: d.noiDung, suCo: d.suCo, anh: (d.anh || []).map((a) => ({ url: a, thumb: a })) });
        return { ok: true };
      case 'requests.list': {
        let list = reqs;
        if (d.scope === 'pending') list = reqs.filter((r) => r.trangThai === 'Chờ duyệt');
        else if (d.scope !== 'all') list = reqs.filter((r) => r.maNV === u.maNV);
        return list.slice().reverse().map((r) => Object.assign({}, r, { hoTen: byId(r.maNV).hoTen, tenLoai: TYPES[r.loai] }));
      }
      case 'requests.create':
        if ((d.loai === 'tam_ung' || d.loai === 'phu_cap') && !(Number(d.soTien) > 0)) throw new Error('Cần nhập số tiền.');
        reqs.push({ maDX: id('DX'), ngayTao: isoDate(now()) + ' ' + hhmm(now()), maNV: u.maNV, loai: d.loai, noiDung: d.noiDung, soTien: Number(d.soTien) || 0, soNgay: Number(d.soNgay) || 0, ngayApDung: d.ngayApDung || isoDate(now()), maViec: d.maViec, trangThai: 'Chờ duyệt', ghiChu: '' });
        return { ok: true };
      case 'requests.decide': { const r = reqs.find((x) => x.maDX === d.maDX); r.trangThai = d.quyetDinh === 'duyet' ? 'Đã duyệt' : 'Từ chối'; r.ghiChu = d.ghiChu || ''; return { ok: true }; }
      case 'payroll.mine': return payroll(u, d.thang || thang);
      case 'admin.today':
        return staff.map((s) => ({ maNV: s.maNV, hoTen: s.hoTen, doi: s.doi, records: att.filter((r) => r.maNV === s.maNV && r.ngay === isoDate(now())).map((r) => Object.assign({ tenCT: siteName(r.maCT) }, r)).concat(s.maNV === 'NV003' ? [{ gio: '07:55', ca: 'sang', loai: 'vao', cachCham: 'GPS', khoangCach: 35, viPham: 0, tenCT: siteName('CT001') }] : []) }));
      case 'admin.payroll': return { thang: d.thang, rows: staff.map((s) => { const p = payroll(s, d.thang); delete p.lich; return p; }) };
      case 'admin.closePayroll': return { ok: true };
      case 'admin.sites': return sites.map((s) => ({ maCT: s.maCT, tenCT: s.tenCT, diaChi: s.diaChi, maQR: s.maQR, banKinh: s.banKinh, coToaDo: true }));
      default: throw new Error('Không có chức năng: ' + action);
    }
  }

  window.TK7_MOCK = { handle };
})();
