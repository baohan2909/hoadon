import React, { useState, useEffect } from 'react'
import { data } from '../lib/api'
import { money, dateVN, LOAI } from '../lib/fmt'
import { Sel, DateBox, Chip, Spin, Drawer } from '../lib/ui'
import ChiTietHoaDon from './ChiTietHoaDon.jsx'

const NGUON_OPTS = [
  { v: '', label: 'Tất cả nguồn' },
  { v: 'mua_vao', label: 'Mua vào' },
  { v: 'ban_ra', label: 'Bán ra' },
  { v: 'mtt_mua', label: 'MTT · mua' },
  { v: 'mtt_ban', label: 'MTT · bán' },
]
const LIMIT = 30
const emptyF = { q: '', nguon: '', ttxly: '', nbmst: '', nmmst: '', khhdon: '', shdon: '', tu: '', den: '' }

export default function KhoHoaDon({ session, onExpire }) {
  const [f, setF] = useState(emptyF)
  const [sort, setSort] = useState({ k: 'tdlap', d: -1 })
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [sel, setSel] = useState(null)

  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }))
  const setInp = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }))

  async function tai(p = page, s = sort) {
    setLoading(true)
    const j = await data.list({ ...f, sort_k: s.k, sort_d: s.d, limit: LIMIT, offset: p * LIMIT })
    setLoading(false)
    if (j.ok) { setRows(j.rows || []); setTotal(j.total ?? 0) }
    else { setRows([]); setTotal(0) }
  }
  useEffect(() => { tai(0, sort) }, [])

  function timKiem() { setPage(0); tai(0, sort) }
  function xoaLoc() { setF(emptyF); setPage(0); setTimeout(() => tai(0, sort), 0) }
  function doiSort(k) {
    const s = { k, d: sort.k === k ? -sort.d : -1 }
    setSort(s); tai(page, s)
  }
  function doiTrang(p) { setPage(p); tai(p, sort) }

  const Th = ({ k, children, cls = '' }) => (
    <th className={'sortable ' + cls} onClick={() => doiSort(k)}>
      {children}{sort.k === k ? (sort.d === -1 ? ' ▼' : ' ▲') : ''}
    </th>
  )
  const maxPage = Math.max(0, Math.ceil(total / LIMIT) - 1)

  return (
    <div>
      <div className="cmdbar">
        <h1>Kho hóa đơn</h1>
        <div className="sub">Tra cứu · lọc · sắp xếp toàn bộ hóa đơn đã tải về</div>
      </div>

      <div className="card">
        <div className="grid4">
          <div><label className="lbl">Tìm nhanh (tên/số HĐ)</label><input className="inp" value={f.q} onChange={setInp('q')} onKeyDown={(e) => e.key === 'Enter' && timKiem()} placeholder="tên NCC, số HĐ…" /></div>
          <div><label className="lbl">Nguồn</label><Sel value={f.nguon} onChange={set('nguon')} options={NGUON_OPTS} /></div>
          <div><label className="lbl">MST người bán</label><input className="inp" value={f.nbmst} onChange={setInp('nbmst')} /></div>
          <div><label className="lbl">MST / CCCD người mua</label><input className="inp" value={f.nmmst} onChange={setInp('nmmst')} /></div>
          <div><label className="lbl">Ký hiệu HĐ</label><input className="inp" value={f.khhdon} onChange={setInp('khhdon')} placeholder="C22TYY" /></div>
          <div><label className="lbl">Số hóa đơn</label><input className="inp" value={f.shdon} onChange={setInp('shdon')} /></div>
          <div><label className="lbl">Mã trạng thái (ttxly)</label><input className="inp" value={f.ttxly} onChange={setInp('ttxly')} /></div>
          <div><label className="lbl">&nbsp;</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-ai" style={{ flex: 1 }} onClick={timKiem}>{loading ? <Spin /> : 'Tìm'}</button>
              <button className="btn-ghost" onClick={xoaLoc}>Xóa lọc</button>
            </div>
          </div>
        </div>
        <div className="grid3" style={{ marginTop: 12 }}>
          <div><label className="lbl">Ngày lập từ</label><DateBox value={f.tu} onChange={set('tu')} /></div>
          <div><label className="lbl">đến</label><DateBox value={f.den} onChange={set('den')} /></div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}><Chip kind="gray">Tổng khớp: <b style={{ marginLeft: 4 }}>{money(total)}</b> hóa đơn</Chip></div>
        </div>
      </div>

      <div className="card">
        {loading ? <div className="center-pad"><Spin /></div> : rows.length === 0 ? (
          <div className="center-pad">Không có hóa đơn khớp bộ lọc.</div>
        ) : (
          <>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="col-idx">#</th>
                    <th>Nguồn</th>
                    <Th k="nbmst">MST bán</Th>
                    <th className="left">Tên người bán</th>
                    <th>MST/CCCD mua</th>
                    <th>Ký hiệu</th>
                    <Th k="shdon">Số HĐ</Th>
                    <Th k="tdlap">Ngày lập</Th>
                    <Th k="tgtcthue" cls="money">Chưa thuế</Th>
                    <Th k="tgtthue" cls="money">VAT</Th>
                    <Th k="tgtttbso" cls="money">Tổng TT</Th>
                    <Th k="ttxly">ttxly</Th>
                    <th>Kỳ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} onClick={() => setSel(r)} style={{ cursor: 'pointer' }}>
                      <td className="col-idx">{page * LIMIT + i + 1}</td>
                      <td><Chip kind="gray">{LOAI[r.nguon] || r.nguon}</Chip></td>
                      <td>{r.nbmst}</td>
                      <td className="left">{r.nbten}</td>
                      <td>{r.nmmst || r.nmcccd || ''}</td>
                      <td>{r.khhdon}</td>
                      <td>{r.shdon}</td>
                      <td>{dateVN(r.tdlap)}</td>
                      <td className="money">{money(r.tgtcthue)}</td>
                      <td className="money">{money(r.tgtthue)}</td>
                      <td className="money">{money(r.tgtttbso)}</td>
                      <td>{r.ttxly ?? ''}</td>
                      <td>{r.ky ? (r.ve_muon ? <Chip kind="warn">{r.ky} · muộn</Chip> : <span style={{ fontFamily: 'var(--mono)' }}>{r.ky}</span>) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <button className="btn-mini" disabled={page <= 0} onClick={() => doiTrang(page - 1)}>← Trước</button>
              <span className="small muted">Trang {page + 1} / {maxPage + 1}</span>
              <button className="btn-mini" disabled={page >= maxPage} onClick={() => doiTrang(page + 1)}>Sau →</button>
            </div>
          </>
        )}
      </div>

      {sel && (
        <Drawer onClose={() => setSel(null)}>
          <ChiTietHoaDon invoice={sel} session={session} onExpire={onExpire} onClose={() => setSel(null)} />
        </Drawer>
      )}
    </div>
  )
}
