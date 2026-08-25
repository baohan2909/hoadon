import React, { useState, useEffect } from 'react'
import { portal, data } from '../lib/api'
import { LOAI, splitMonths, isoMonthStart, isoToday, dateVN, dateTimeVN, money } from '../lib/fmt'
import { Sel, DateBox, ProgressBar, Chip, Spin } from '../lib/ui'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const LOAI_OPTS = [
  { v: 'all', label: 'Tất cả 4 loại' },
  { v: 'mua_vao', label: 'Mua vào' },
  { v: 'ban_ra', label: 'Bán ra' },
  { v: 'mtt_mua', label: 'Máy tính tiền · mua' },
  { v: 'mtt_ban', label: 'Máy tính tiền · bán' },
]

export default function TaiHoaDon({ session, onExpire, goKho }) {
  const [loai, setLoai] = useState('all')
  const [tu, setTu] = useState(isoMonthStart())
  const [den, setDen] = useState(isoToday())
  const [running, setRunning] = useState(false)
  const [pct, setPct] = useState(0)
  const [curLabel, setCurLabel] = useState('')
  const [tot, setTot] = useState({ tong: 0, moi: 0, trung: 0, loi: 0 })
  const [log, setLog] = useState([])
  const [batches, setBatches] = useState([])

  // ── Lấy chi tiết dòng hàng hàng loạt (P1) ──
  const [demCt, setDemCt] = useState({ mua: 0, ban: 0 })
  const [ctNguon, setCtNguon] = useState('mua')
  const [ctRun, setCtRun] = useState(false)
  const [ctStop, setCtStop] = useState(false)
  const [ctPct, setCtPct] = useState(0)
  const [ctMsg, setCtMsg] = useState('')

  async function taiDem() { const j = await data.demThieu(); if (j.ok) setDemCt({ mua: j.mua, ban: j.ban }) }
  useEffect(() => { taiDem() }, [])

  async function layChiTietLo() {
    if (ctRun) return
    setCtRun(true); setCtStop(false); setCtPct(0); setCtMsg('Đang lấy danh sách tờ thiếu…')
    const j = await data.thieuChiTiet(ctNguon)
    if (!j.ok) { setCtRun(false); setCtMsg('Không đọc được danh sách'); return }
    const ds = j.rows || []
    if (ds.length === 0) { setCtRun(false); setCtMsg('Tất cả đã có chi tiết ✓'); return }
    let ok = 0, loi = 0
    for (let i = 0; i < ds.length; i++) {
      if (ctStop) { setCtMsg(`Đã dừng ở ${i}/${ds.length}.`); break }
      const r = ds[i]
      setCtMsg(`Đang lấy chi tiết ${i + 1}/${ds.length} · ${r.nbmst || ''} · ${r.khhdon || ''}${r.shdon || ''}`)
      const kq = await portal.detail(session.token, { id: r.id, nbmst: r.nbmst, khhdon: r.khhdon, khmshdon: r.khmshdon, shdon: r.shdon, nguon: r.nguon })
      if (kq.status === 401) { onExpire(); return }
      if (kq.ok) ok++; else loi++
      setCtPct(((i + 1) / ds.length) * 100)
      await sleep(kq.ratelimit ? 6000 : 500)
    }
    setCtRun(false)
    setCtMsg(`Xong đợt: ${ok} tờ lấy được${loi ? ` · ${loi} lỗi (thử lại sau)` : ''}.`)
    taiDem()
  }

  async function taiBatches() {
    const j = await data.batches()
    if (j.ok) setBatches(j.rows || [])
  }
  useEffect(() => { taiBatches() }, [])

  async function batDau() {
    if (running) return
    if (tu > den) { alert('Từ ngày phải ≤ đến ngày.'); return }
    setRunning(true); setPct(0); setLog([]); setTot({ tong: 0, moi: 0, trung: 0, loi: 0 })

    const loais = loai === 'all' ? ['mua_vao', 'ban_ra', 'mtt_mua', 'mtt_ban'] : [loai]
    const segs = splitMonths(tu, den)
    const jobs = []
    for (const l of loais) for (const s of segs) jobs.push({ l, ...s })

    const run = { tong: 0, moi: 0, trung: 0, loi: 0 }
    const lines = []

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i]
      setCurLabel(`${LOAI[job.l]} · ${dateVN(job.tu)}–${dateVN(job.den)}`)

      let state = null, done = false, total = null, jobErr = null, calls = 0
      const jt = { tong: 0, moi: 0, trung: 0, loi: 0 }

      do {
        const r = await portal.pull(session.token, job.l, job.tu, job.den, session.mst, state)
        if (!r.ok && r.status === 401) { onExpire(); setRunning(false); return }
        if (!r.ok) {
          jobErr = (r.status === 403 ? 'Bị chặn (403)' : (r.loi || 'lỗi')) + (r.chi_tiet ? ' · ' + String(r.chi_tiet).slice(0, 120) : '')
          jt.tong += r.tong || 0; jt.moi += r.so_moi || 0; jt.trung += r.so_trung || 0; jt.loi += r.so_loi || 0
          break
        }
        if (total === null) total = r.total
        jt.tong += r.tong || 0; jt.moi += r.so_moi || 0; jt.trung += r.so_trung || 0; jt.loi += r.so_loi || 0
        state = r.state; done = r.done
        if (r.ratelimit) { setCurLabel(`${LOAI[job.l]} · cổng chặn tốc độ, đợi rồi tải tiếp…`); await sleep(6000) }
        const sub = total ? Math.min(1, jt.tong / total) : (done ? 1 : 0.5)
        setPct(((i + sub) / jobs.length) * 100)
        setTot({ tong: run.tong + jt.tong, moi: run.moi + jt.moi, trung: run.trung + jt.trung, loi: run.loi + jt.loi })
        if (++calls > 20000) break
      } while (!done)

      run.tong += jt.tong; run.moi += jt.moi; run.trung += jt.trung; run.loi += jt.loi
      setTot({ ...run })
      lines.unshift(jobErr ? { ...job, ok: false, msg: jobErr, moi: jt.moi } : { ...job, ok: true, tong: jt.tong, moi: jt.moi, trung: jt.trung, loi: jt.loi })
      setLog([...lines])
      setPct(((i + 1) / jobs.length) * 100)
      if (i < jobs.length - 1) await sleep(2000) // giãn giữa các loại để cổng khỏi chặn

      await data.nhatKy({ mst: session.mst, loai: job.l, tu: job.tu, den: job.den, so_moi: jt.moi, so_trung: jt.trung, so_loi: jt.loi, thong_bao: jobErr })
    }

    setCurLabel('Đang gán kỳ & quét rủi ro…')
    try { await data.ganKy(); await data.quet() } catch (_) {}
    setCurLabel('Hoàn tất · đã gán kỳ & quét rủi ro')
    setRunning(false)
    taiBatches()
  }

  return (
    <div>
      <div className="cmdbar">
        <h1>Tải hóa đơn</h1>
        <div className="sub">Kéo hóa đơn từ cổng thuế về kho · tự cắt theo từng tháng · chống trùng tự động</div>
      </div>

      <div className="card">
        <div className="card-t">Thiết lập đợt tải</div>
        <div className="grid3">
          <div><label className="lbl">Loại hóa đơn</label><Sel value={loai} onChange={setLoai} options={LOAI_OPTS} /></div>
          <div><label className="lbl">Từ ngày</label><DateBox value={tu} onChange={setTu} /></div>
          <div><label className="lbl">Đến ngày</label><DateBox value={den} onChange={setDen} /></div>
        </div>
        <button className="btn-ai" onClick={batDau} disabled={running} style={{ marginTop: 14 }}>
          {running ? <><Spin /> Đang tải…</> : 'Bắt đầu tải'}
        </button>
        <span className="hint" style={{ marginLeft: 12 }}>Token phiên còn hạn: {dateTimeVN(session.exp) || 'không rõ'}</span>
      </div>

      {(running || pct > 0) && (
        <div className="card">
          <ProgressBar nhan={curLabel || 'Đang chuẩn bị'} pct={pct} so={`${tot.moi} mới`} />
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <Chip kind="ok">Tổng lấy: {money(tot.tong)}</Chip>
            <Chip>Mới: {money(tot.moi)}</Chip>
            <Chip>Trùng: {money(tot.trung)}</Chip>
            {tot.loi > 0 && <Chip kind="err">Lỗi ghi: {money(tot.loi)}</Chip>}
          </div>
          {!running && pct >= 100 && (
            <button className="btn-mini" style={{ marginTop: 12 }} onClick={goKho}>Xem trong Kho hóa đơn →</button>
          )}
        </div>
      )}

      {log.length > 0 && (
        <div className="card">
          <div className="card-t">Chi tiết theo tháng</div>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Loại</th><th>Khoảng</th><th>Tổng</th><th>Mới</th><th>Trùng</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {log.map((r, i) => (
                  <tr key={i}>
                    <td>{LOAI[r.l]}</td>
                    <td>{dateVN(r.tu)}–{dateVN(r.den)}</td>
                    <td>{r.ok ? money(r.tong) : '—'}</td>
                    <td>{r.ok ? money(r.moi) : '—'}</td>
                    <td>{r.ok ? money(r.trung) : '—'}</td>
                    <td>{r.ok ? <Chip kind="ok">xong</Chip> : <Chip kind="err">{r.msg}</Chip>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-t">Lấy chi tiết dòng hàng (nền cho Sổ mua vào)</div>
        <div className="small muted" style={{ marginBottom: 10 }}>
          Còn thiếu chi tiết: <Chip kind={demCt.mua ? 'warn' : 'ok'}>Mua vào {money(demCt.mua)}</Chip> <Chip kind="gray">Bán ra {money(demCt.ban)}</Chip>
          <span> — lấy dòng hàng của từng hóa đơn về kho (chạy nền, tự nghỉ khi cổng chặn; đóng tab là dừng).</span>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ minWidth: 180 }}>
            <label className="lbl">Phạm vi</label>
            <Sel value={ctNguon} onChange={setCtNguon} options={[
              { v: 'mua', label: 'Mua vào (ưu tiên)' },
              { v: 'ban', label: 'Bán ra' },
              { v: 'all', label: 'Tất cả' },
            ]} />
          </div>
          {!ctRun ? (
            <button className="btn-ai" onClick={layChiTietLo} disabled={ctNguon === 'mua' ? !demCt.mua : ctNguon === 'ban' ? !demCt.ban : !(demCt.mua + demCt.ban)}>Lấy chi tiết hàng loạt</button>
          ) : (
            <button className="btn-ghost" onClick={() => setCtStop(true)}>Dừng</button>
          )}
          {ctMsg && <Chip>{ctMsg}</Chip>}
        </div>
        {ctRun && <div style={{ marginTop: 10 }}><ProgressBar pct={ctPct} /></div>}
      </div>

      <div className="card">
        <div className="card-t">Nhật ký các đợt tải gần đây</div>
        {batches.length === 0 ? <div className="muted small">Chưa có.</div> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th className="col-idx">#</th><th>Thời điểm</th><th>Loại</th><th>Khoảng</th><th>Mới</th><th>Trùng</th><th>Lỗi</th></tr></thead>
              <tbody>
                {batches.map((b, i) => (
                  <tr key={b.id}>
                    <td className="col-idx">{i + 1}</td>
                    <td>{dateTimeVN(b.created_at)}</td>
                    <td>{LOAI[b.loai] || b.loai}</td>
                    <td>{dateVN(b.tu_ngay)}–{dateVN(b.den_ngay)}</td>
                    <td>{money(b.so_moi)}</td>
                    <td>{money(b.so_trung)}</td>
                    <td>{b.so_loi ? <Chip kind="err">{b.so_loi}</Chip> : '0'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
