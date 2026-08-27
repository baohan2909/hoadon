import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN } from '../lib/fmt'
import { Sel, DateBox, Chip, Spin } from '../lib/ui'

// Kỳ liền trước: '2026-08'→'2026-07' · '2026-01'→'2025-12' · '2026-Q3'→'2026-Q2' · '2026-Q1'→'2025-Q4'
function kyTruoc(ma) {
  let m = /^(\d{4})-(\d{2})$/.exec(ma || '')
  if (m) { let y = +m[1], t = +m[2] - 1; if (t < 1) { t = 12; y-- } return `${y}-${String(t).padStart(2, '0')}` }
  m = /^(\d{4})-Q(\d)$/.exec(ma || '')
  if (m) { let y = +m[1], q = +m[2] - 1; if (q < 1) { q = 4; y-- } return `${y}-Q${q}` }
  return null
}
const pctDelta = (nay, truoc) => (truoc ? Math.round(((nay - truoc) / Math.abs(truoc)) * 100) : null)
const laQuyKy = (ma) => /-Q\d$/.test(ma || '')

// Chuỗi thuế lũy kế: phải nộp = ra − vào − dư khấu trừ kỳ trước; âm → nộp 0, dư chuyển tiếp.
// (Giả định toàn bộ thuế đầu vào đủ điều kiện khấu trừ.)
function tinhChuoi(dsKy, tongKy, kyChon) {
  const loaiQuy = laQuyKy(kyChon)
  const kys = dsKy.filter(k => laQuyKy(k) === loaiQuy).sort()
  const out = []
  let du = 0
  for (const k of kys) {
    const t = tongKy[k] || {}
    const ra = Number(t.ra_thue) || 0, vao = Number(t.vao_thue) || 0
    const truocDu = du
    const con = ra - vao - truocDu
    const nop = Math.max(0, con)
    du = con < 0 ? -con : 0
    out.push({ ky: k, ra, vao, kt_truoc: truocDu, nop, du_sau: du })
  }
  return out
}

function TheSo({ nhan, so, mau, sub }) {
  return (
    <div className="card bc-the">
      <div className="bc-nhan">{nhan}</div>
      <div className="bc-so" style={mau ? { color: mau } : undefined}>{money(so)}<span className="bc-dv">đ</span></div>
      {sub}
    </div>
  )
}
const Delta = ({ v }) => v == null ? null : (
  <div className={'bc-delta ' + (v > 0 ? 'len' : v < 0 ? 'xuong' : '')}>{v > 0 ? '▲' : v < 0 ? '▼' : '•'} {Math.abs(v)}% so kỳ trước</div>
)

function BieuDoKy({ ds, kyChon }) {
  const W = 760, H = 210, padL = 8, padB = 26, padT = 10
  const max = Math.max(1, ...ds.map(d => Math.max(d.ra, d.vao, d.nop)))
  const bw = (W - padL * 2) / ds.length
  const y = (v) => padT + (H - padB - padT) * (1 - v / max)
  const duong = ds.map((d, i) => `${i === 0 ? 'M' : 'L'}${padL + bw * i + bw / 2},${y(d.nop)}`).join(' ')
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: 560, display: 'block' }}>
        {ds.map((d, i) => {
          const x = padL + bw * i
          const cot = bw * 0.28
          return (
            <g key={d.ky} opacity={d.ky === kyChon ? 1 : 0.82}>
              <rect x={x + bw * 0.14} y={y(d.ra)} width={cot} height={H - padB - y(d.ra)} rx="3" fill="var(--teal)" />
              <rect x={x + bw * 0.14 + cot + 3} y={y(d.vao)} width={cot} height={H - padB - y(d.vao)} rx="3" fill="var(--gold)" />
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="9.5" fill={d.ky === kyChon ? 'var(--teal-deep)' : 'var(--ink2)'} fontWeight={d.ky === kyChon ? 700 : 500}>
                {d.ky.replace(/^\d{4}-/, '')}
              </text>
            </g>
          )
        })}
        <path d={duong} fill="none" stroke="var(--magenta)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {ds.map((d, i) => (
          <circle key={d.ky} cx={padL + bw * i + bw / 2} cy={y(d.nop)} r={d.ky === kyChon ? 4 : 2.6} fill="var(--magenta)" />
        ))}
      </svg>
    </div>
  )
}

export default function BaoCao() {
  const [tab, setTab] = useState('thue')

  // ── Tab thuế theo kỳ ──
  const [dsKy, setDsKy] = useState([])
  const [ky, setKy] = useState('')
  const [rows, setRows] = useState([])       // phân rã thuế suất kỳ này
  const [tongKy, setTongKy] = useState({})   // ma_ky → tổng (từ doi_chieu)
  const [loading, setLoading] = useState(false)

  // ── Tab NCC / KH ──
  const [tu, setTu] = useState(''); const [den, setDen] = useState('')
  const [bxh, setBxh] = useState([]); const [bxhLoad, setBxhLoad] = useState(false)

  useEffect(() => { (async () => {
    const [k, d] = await Promise.all([data.kyList(), data.doiChieu()])
    if (k.ok) {
      const ds = (k.rows || []).map(r => r.ma_ky)
      setDsKy(ds)
      if (ds.length && !ky) { setKy(ds[0]); taiThue(ds[0]) }
    }
    if (d.ok) { const m = {}; for (const t of (d.thuc || [])) m[t.ma_ky] = t; setTongKy(m) }
  })() }, [])

  async function taiThue(k = ky) {
    if (!k) return
    setLoading(true)
    const r = await data.bcaoThue(k)
    setLoading(false)
    setRows(r.ok ? (r.rows || []) : [])
  }
  async function taiBxh(loai = tab) {
    setBxhLoad(true)
    const r = loai === 'ncc' ? await data.bcaoNcc({ tu, den }) : await data.bcaoKh({ tu, den })
    setBxhLoad(false)
    setBxh(r.ok ? (r.rows || []) : [])
  }
  function doiTab(t) { setTab(t); if (t !== 'thue') { setBxh([]); setTimeout(() => taiBxh(t), 0) } }

  const nay = tongKy[ky] || {}
  const truoc = tongKy[kyTruoc(ky)] || null
  const chuoi = tinhChuoi(dsKy, tongKy, ky)
  const dongNay = chuoi.find(c => c.ky === ky) || { ra: 0, vao: 0, kt_truoc: 0, nop: (Number(nay.ra_thue) || 0) - (Number(nay.vao_thue) || 0), du_sau: 0 }
  const dongTruoc = chuoi.find(c => c.ky === kyTruoc(ky)) || null
  const phaiNop = dongNay.nop
  const phaiNopTruoc = dongTruoc ? dongTruoc.nop : null
  const ra = rows.filter(r => r.chieu === 'ra')
  const vao = rows.filter(r => r.chieu === 'vao')

  async function xuatExcelThue() {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const th = [
      [`BÁO CÁO THUẾ GTGT — KỲ ${ky}`],
      [`NS INVOICE · xuất ${new Date().toLocaleString('vi-VN')} · số liệu tổng hợp từ hóa đơn đã tải (tạm tính)`],
      [],
      ['CHỈ TIÊU', 'GIÁ TRỊ (đ)'],
      ['Doanh thu đầu ra (chưa thuế)', Number(nay.ra_cthue) || 0],
      ['Thuế GTGT đầu ra', Number(nay.ra_thue) || 0],
      ['Giá trị mua vào (chưa thuế)', Number(nay.vao_cthue) || 0],
      ['Thuế GTGT đầu vào', Number(nay.vao_thue) || 0],
      ['KT kỳ trước chuyển sang', dongNay.kt_truoc],
      ['THUẾ PHẢI NỘP TẠM TÍNH (ra − vào − KT chuyển kỳ)', phaiNop],
      ['Dư khấu trừ chuyển kỳ sau', dongNay.du_sau],
      ['Số hóa đơn bán ra', Number(nay.so_ra) || 0],
      ['Số hóa đơn mua vào', Number(nay.so_vao) || 0],
      [],
      ['PHÂN RÃ THEO THUẾ SUẤT — ĐẦU RA'],
      ['Thuế suất', 'Số dòng', 'Chưa thuế', 'Tiền thuế'],
      ...ra.map(r => [r.tsuat, Number(r.so_dong), Number(r.cthue) || 0, Number(r.thue) || 0]),
      [],
      ['PHÂN RÃ THEO THUẾ SUẤT — ĐẦU VÀO'],
      ['Thuế suất', 'Số dòng', 'Chưa thuế', 'Tiền thuế'],
      ...vao.map(r => [r.tsuat, Number(r.so_dong), Number(r.cthue) || 0, Number(r.thue) || 0]),
    ]
    const w1 = XLSX.utils.aoa_to_sheet(th); w1['!cols'] = [{ wch: 40 }, { wch: 16 }, { wch: 16 }, { wch: 16 }]
    XLSX.utils.book_append_sheet(wb, w1, 'TongHop')
    for (const [nguon, tenSheet] of [['ban', 'BangKe-BanRa'], ['mua', 'BangKe-MuaVao']]) {
      const bk = await data.bangKe({ nguon, ma_ky: ky, limit: 5000 })
      const rowsBk = bk.ok ? (bk.rows || []) : []
      const aoa = [
        [`BẢNG KÊ ${nguon === 'ban' ? 'BÁN RA' : 'MUA VÀO'} — KỲ ${ky}`], [],
        ['STT', 'Ký hiệu', 'Số HĐ', 'Ngày lập', nguon === 'ban' ? 'Người mua' : 'Người bán', 'MST', 'Chưa thuế', 'Thuế suất', 'Tiền thuế', 'Về muộn'],
        ...rowsBk.map((r, i) => [i + 1, r.khhdon, r.shdon, dateVN(r.tdlap), r.ten || '', r.mst || '', Number(r.cthue) || 0, r.tsuat || '', Number(r.thue) || 0, r.ve_muon ? 'x' : '']),
      ]
      const w = XLSX.utils.aoa_to_sheet(aoa)
      w['!cols'] = [{ wch: 6 }, { wch: 10 }, { wch: 10 }, { wch: 11 }, { wch: 40 }, { wch: 14 }, { wch: 15 }, { wch: 10 }, { wch: 13 }, { wch: 8 }]
      XLSX.utils.book_append_sheet(wb, w, tenSheet)
    }
    XLSX.writeFile(wb, `bao-cao-thue-${ky}.xlsx`)
  }

  async function xuatExcelBxh() {
    const XLSX = await import('xlsx')
    const tenLoai = tab === 'ncc' ? 'NHA-CUNG-CAP' : 'KHACH-HANG'
    const aoa = [
      [`BÁO CÁO ${tab === 'ncc' ? 'NHÀ CUNG CẤP' : 'KHÁCH HÀNG'}${tu || den ? ` · ${tu || '…'} → ${den || '…'}` : ' · toàn bộ'}`], [],
      ['Hạng', 'MST', 'Tên', 'Số HĐ', 'Chưa thuế', 'VAT', 'Tổng TT', 'Tỷ trọng %', 'Gần nhất'],
      ...bxh.map((r, i) => [i + 1, r.mst, r.ten, Number(r.so_hd), Number(r.cthue) || 0, Number(r.thue) || 0, Number(r.tong) || 0,
        tongBxh ? Math.round(((Number(r.tong) || 0) / tongBxh) * 1000) / 10 : 0, r.gan_nhat || '']),
    ]
    const w = XLSX.utils.aoa_to_sheet(aoa)
    w['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 44 }, { wch: 8 }, { wch: 15 }, { wch: 13 }, { wch: 15 }, { wch: 10 }, { wch: 11 }]
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, w, 'BXH')
    XLSX.writeFile(wb, `bao-cao-${tenLoai.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  const tongBxh = bxh.reduce((s, r) => s + (Number(r.tong) || 0), 0)

  return (
    <div>
      <div className="cmdbar">
        <h1>Báo cáo & Thống kê</h1>
        <div className="sub">Báo cáo thuế theo kỳ · xếp hạng nhà cung cấp · khách hàng — tổng hợp từ kho hóa đơn</div>
      </div>

      <div className="bc-tabs">
        <button className={'bc-tab' + (tab === 'thue' ? ' on' : '')} onClick={() => doiTab('thue')}>Thuế theo kỳ</button>
        <button className={'bc-tab' + (tab === 'ncc' ? ' on' : '')} onClick={() => doiTab('ncc')}>Nhà cung cấp</button>
        <button className={'bc-tab' + (tab === 'kh' ? ' on' : '')} onClick={() => doiTab('kh')}>Khách hàng</button>
      </div>

      {tab === 'thue' && (
        <>
          <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 200 }}>
              <label className="lbl">Kỳ kê khai</label>
              <Sel value={ky} onChange={(v) => { setKy(v); taiThue(v) }} options={dsKy.map(k => ({ v: k, label: k }))} placeholder="Chọn kỳ…" />
            </div>
            <button className="btn-ai" onClick={xuatExcelThue} disabled={!ky || loading}>Xuất Excel báo cáo kỳ</button>
            {loading && <Spin />}
          </div>

          {!ky ? <div className="card center-pad">Chưa có kỳ — vào <b>Kỳ kê khai</b> tạo kỳ + gán kỳ trước.</div> : (
            <>
              <div className="grid3">
                <TheSo nhan="THUẾ GTGT ĐẦU RA" so={nay.ra_thue || 0}
                  sub={<><div className="small muted">{money(nay.so_ra || 0)} hóa đơn bán ra · chưa thuế {money(nay.ra_cthue || 0)}đ</div><Delta v={truoc ? pctDelta(Number(nay.ra_thue) || 0, Number(truoc.ra_thue) || 0) : null} /></>} />
                <TheSo nhan="THUẾ GTGT ĐẦU VÀO" so={nay.vao_thue || 0}
                  sub={<><div className="small muted">{money(nay.so_vao || 0)} hóa đơn mua vào · chưa thuế {money(nay.vao_cthue || 0)}đ</div><Delta v={truoc ? pctDelta(Number(nay.vao_thue) || 0, Number(truoc.vao_thue) || 0) : null} /></>} />
                <TheSo nhan="PHẢI NỘP TẠM TÍNH" so={phaiNop} mau="var(--magenta)"
                  sub={<>
                    <div className="small muted">= ra − vào − KT kỳ trước chuyển sang ({money(dongNay.kt_truoc)}đ){dongNay.du_sau > 0 ? <> · dư chuyển kỳ sau: <b>{money(dongNay.du_sau)}đ</b></> : null}</div>
                    <Delta v={pctDelta(phaiNop, phaiNopTruoc)} />
                  </>} />
              </div>

              <div className="grid2">
                {[['ĐẦU RA — theo thuế suất', ra], ['ĐẦU VÀO — theo thuế suất', vao]].map(([tit, ds]) => (
                  <div className="card" key={tit}>
                    <div className="card-t">{tit}</div>
                    {ds.length === 0 ? <div className="center-pad small muted">{loading ? <Spin /> : 'Không có dữ liệu kỳ này.'}</div> : (
                      <table className="tbl">
                        <thead><tr><th className="left">Thuế suất</th><th>Số dòng</th><th className="money">Chưa thuế</th><th className="money">Tiền thuế</th></tr></thead>
                        <tbody>
                          {ds.map((r) => (
                            <tr key={r.tsuat}>
                              <td className="left"><Chip kind="gray">{r.tsuat}</Chip></td>
                              <td style={{ textAlign: 'center' }}>{money(r.so_dong)}</td>
                              <td className="money">{money(r.cthue)}</td>
                              <td className="money"><b>{money(r.thue)}</b></td>
                            </tr>
                          ))}
                          <tr>
                            <td className="left"><b>Tổng</b></td>
                            <td style={{ textAlign: 'center' }}><b>{money(ds.reduce((s, r) => s + Number(r.so_dong), 0))}</b></td>
                            <td className="money"><b>{money(ds.reduce((s, r) => s + (Number(r.cthue) || 0), 0))}</b></td>
                            <td className="money"><b>{money(ds.reduce((s, r) => s + (Number(r.thue) || 0), 0))}</b></td>
                          </tr>
                        </tbody>
                      </table>
                    )}
                  </div>
                ))}
              </div>

              {chuoi.length > 1 && (
                <div className="card">
                  <div className="card-t">Xu hướng {Math.min(chuoi.length, 12)} kỳ gần nhất — cột: thuế ra (xanh) · thuế vào (vàng) · đường: phải nộp</div>
                  <BieuDoKy ds={chuoi.slice(-12)} kyChon={ky} />
                </div>
              )}

              <div className="card">
                <div className="card-t">Dòng thuế & khấu trừ chuyển kỳ <span className="small muted">(giả định toàn bộ thuế đầu vào đủ điều kiện khấu trừ)</span></div>
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead><tr><th className="left">Kỳ</th><th className="money">Thuế đầu ra</th><th className="money">Thuế đầu vào</th><th className="money">KT kỳ trước chuyển sang</th><th className="money">Phải nộp</th><th className="money">Dư chuyển kỳ sau</th></tr></thead>
                    <tbody>
                      {chuoi.map((c) => (
                        <tr key={c.ky} style={c.ky === ky ? { background: '#E9F5F2' } : undefined}>
                          <td className="left"><b>{c.ky}</b>{c.ky === ky ? <Chip kind="ok">đang xem</Chip> : null}</td>
                          <td className="money">{money(c.ra)}</td>
                          <td className="money">{money(c.vao)}</td>
                          <td className="money">{c.kt_truoc ? money(c.kt_truoc) : '—'}</td>
                          <td className="money"><b style={c.nop > 0 ? { color: 'var(--magenta)' } : undefined}>{money(c.nop)}</b></td>
                          <td className="money">{c.du_sau ? <b style={{ color: 'var(--teal-deep)' }}>{money(c.du_sau)}</b> : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {tab !== 'thue' && (
        <>
          <div className="card" style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div><label className="lbl">Từ ngày</label><DateBox value={tu} onChange={setTu} /></div>
            <div><label className="lbl">Đến ngày</label><DateBox value={den} onChange={setDen} /></div>
            <button className="btn-ai" onClick={() => taiBxh()} disabled={bxhLoad}>{bxhLoad ? <Spin /> : 'Xem'}</button>
            <button className="btn-gold" onClick={xuatExcelBxh} disabled={!bxh.length}>Xuất Excel</button>
            <div style={{ flex: 1 }} />
            <Chip kind="gray">{money(bxh.length)} {tab === 'ncc' ? 'nhà cung cấp' : 'khách hàng'} · tổng {money(tongBxh)}đ</Chip>
          </div>
          <div className="card">
            {bxhLoad ? <div className="center-pad"><Spin /></div> : bxh.length === 0 ? (
              <div className="center-pad small muted">Chưa có dữ liệu — bấm "Xem".</div>
            ) : (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr><th>#</th><th>MST</th><th className="left">{tab === 'ncc' ? 'Nhà cung cấp' : 'Khách hàng'}</th><th>Số HĐ</th><th className="money">Chưa thuế</th><th className="money">VAT</th><th className="money">Tổng TT</th><th className="left" style={{ minWidth: 160 }}>Tỷ trọng</th><th>Gần nhất</th></tr>
                  </thead>
                  <tbody>
                    {bxh.map((r, i) => {
                      const pct = tongBxh ? ((Number(r.tong) || 0) / tongBxh) * 100 : 0
                      return (
                        <tr key={r.mst + i}>
                          <td>{i + 1}</td>
                          <td>{r.mst}</td>
                          <td className="left">{r.ten || <span className="muted">—</span>}</td>
                          <td style={{ textAlign: 'center' }}>{money(r.so_hd)}</td>
                          <td className="money">{money(r.cthue)}</td>
                          <td className="money">{money(r.thue)}</td>
                          <td className="money"><b>{money(r.tong)}</b></td>
                          <td className="left">
                            <div className="bc-bar"><div className="bc-fill" style={{ width: `${Math.max(pct, 1)}%` }} /></div>
                            <span className="small muted">{pct.toFixed(1)}%</span>
                          </td>
                          <td>{r.gan_nhat ? dateVN(r.gan_nhat) : ''}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
