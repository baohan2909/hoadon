import React, { useState, useRef, useEffect } from 'react'
import { ai } from '../lib/api'
import { Spin } from '../lib/ui'

const GOI_Y = [
  'Tháng này mua NCC nào nhiều nhất?',
  'Có cảnh báo rủi ro nào mới?',
  'Hóa đơn nào trên 20 triệu chưa thanh toán đủ?',
  'Tổng VAT đầu vào theo tháng năm nay',
]

export default function TroLyAI() {
  const [msgs, setMsgs] = useState([])
  const [inp, setInp] = useState('')
  const [busy, setBusy] = useState(false)
  const logRef = useRef(null)

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [msgs, busy])

  async function gui(cauHoi) {
    const ch = (cauHoi ?? inp).trim()
    if (!ch || busy) return
    setInp('')
    const lichSu = msgs.slice(-6).map(m => ({ role: m.role, content: m.content }))
    setMsgs(m => [...m, { role: 'user', content: ch }])
    setBusy(true)
    const r = await ai.hoi(ch, lichSu)
    setBusy(false)
    setMsgs(m => [...m, { role: 'assistant', content: r.ok ? r.tra_loi : `Lỗi: ${r.loi || 'không rõ'}${r.chi_tiet ? ' — ' + r.chi_tiet : ''}` }])
  }

  return (
    <div>
      <div className="cmdbar">
        <h1>Trợ lý AI</h1>
        <div className="sub">Hỏi thẳng trên kho hóa đơn — AI chỉ đọc số liệu qua công cụ truy vấn, không tự chạy lệnh trên dữ liệu</div>
      </div>

      <div className="card chat-box">
        <div className="chat-log" ref={logRef}>
          {msgs.length === 0 && (
            <div className="center-pad" style={{ color: 'var(--ink2)' }}>
              Chưa có hội thoại — chọn một câu gợi ý bên dưới hoặc gõ câu hỏi.
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={'msg ' + (m.role === 'user' ? 'user' : 'bot')}>{m.content}</div>
          ))}
          {busy && <div className="msg bot"><Spin /> Đang tra số liệu…</div>}
        </div>

        <div className="goiy">
          {GOI_Y.map(g => <button key={g} onClick={() => gui(g)} disabled={busy}>{g}</button>)}
        </div>

        <div className="chat-input">
          <input className="inp" placeholder="Ví dụ: quý 2 bán ra bao nhiêu tiền thuế?" value={inp}
            onChange={e => setInp(e.target.value)} onKeyDown={e => e.key === 'Enter' && gui()} />
          <button className="btn-ai" onClick={() => gui()} disabled={busy}>{busy ? <Spin /> : 'Gửi'}</button>
        </div>
      </div>
    </div>
  )
}
