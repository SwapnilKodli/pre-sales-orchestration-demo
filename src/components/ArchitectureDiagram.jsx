import React from 'react'

/**
 * The planes and who may talk to whom. Solid = the deterministic path a record
 * takes. Dashed = the language plane, which is only ever handed facts and only
 * ever hands back words.
 */
export default function ArchitectureDiagram() {
  const box = (x, y, w, h, title, sub, opts = {}) => (
    <g key={title}>
      <rect
        x={x} y={y} width={w} height={h}
        fill={opts.fill ?? '#ffffff'}
        stroke="#000000"
        strokeWidth="1"
        strokeDasharray={opts.dashed ? '4 3' : undefined}
        rx="2"
      />
      <text x={x + 12} y={y + 22} fontSize="12.5" fontWeight="500" fill={opts.fill === '#000000' ? '#fff' : '#000'}>
        {title}
      </text>
      {sub && (
        <text x={x + 12} y={y + 39} fontSize="10.5" fill={opts.fill === '#000000' ? '#bdbdbd' : '#6a6a6a'}>
          {sub}
        </text>
      )}
      {opts.sub2 && (
        <text x={x + 12} y={y + 54} fontSize="10.5" fill={opts.fill === '#000000' ? '#bdbdbd' : '#6a6a6a'}>
          {opts.sub2}
        </text>
      )}
    </g>
  )

  const arrow = (x1, y1, x2, y2, dashed = false) => (
    <line
      key={`${x1}-${y1}-${x2}-${y2}`}
      x1={x1} y1={y1} x2={x2} y2={y2}
      stroke="#000000" strokeWidth="1"
      strokeDasharray={dashed ? '3 3' : undefined}
      markerEnd="url(#tip)"
    />
  )

  return (
    <div className="table-wrap" style={{ border: 'none' }}>
      <svg className="diagram" viewBox="0 0 940 476" role="img" style={{ minWidth: 720 }}
        aria-label="Architecture: intake writes to the record store, the loop reads the due column, the decision core matches a rulebook row, the safety gate decides whether it may leave, connectors send. The knowledge layer feeds a language plane that may only phrase retrieved facts. A watchdog observes and may only stop.">
        <defs>
          <marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="#000000" />
          </marker>
        </defs>

        <text x="0" y="12" fontSize="10" letterSpacing="1.5" fill="#8f8f8f">DETERMINISTIC PLANE</text>

        {box(0, 26, 168, 62, 'Intake', 'look up before write', { sub2: 'merge, never duplicate' })}
        {box(0, 120, 168, 74, 'Record store', 'one row per enquiry', { sub2: 'due-at column = the queue' })}
        {box(212, 120, 190, 74, 'Loop', 'take the earliest due', { sub2: 'push work · pull outcomes' })}
        {box(446, 96, 214, 122, 'Decision core', 'first matching row wins', {
          sub2: 'rulebook held as data',
          fill: '#000000',
        })}
        {box(446, 250, 214, 62, 'Safety gate', 'may we, right now?', { sub2: 'uncertain → no' })}
        {box(704, 96, 208, 62, 'Connectors', 'call · message', { sub2: 'each re-gates itself' })}

        <text x="704" y="212" fontSize="10" letterSpacing="1.5" fill="#8f8f8f">LANGUAGE PLANE</text>
        {box(704, 226, 208, 86, 'Composer', 'phrases retrieved facts', {
          sub2: 'selects nothing · sends nothing',
          dashed: true,
        })}
        {box(704, 342, 208, 62, 'Output guard', 'ungrounded → abort', { sub2: 'the draft is discarded' })}

        {box(446, 342, 214, 62, 'Fact sheet', 'retrieval only', { sub2: 'a miss defers' })}
        {box(0, 250, 168, 74, 'Watchdog', 'read-only', { sub2: 'may only stop, never fix', dashed: true })}

        {/* deterministic path */}
        {arrow(84, 88, 84, 118)}
        {arrow(168, 157, 210, 157)}
        {arrow(402, 157, 444, 157)}
        {arrow(553, 218, 553, 248)}
        {arrow(660, 145, 702, 133)}
        {arrow(660, 281, 702, 281, true)}
        {/* outcome returns through the same door */}
        <path d="M812 158 L812 186 L307 186 L307 194" fill="none" stroke="#000" strokeWidth="1" markerEnd="url(#tip)" />
        <text x="330" y="182" fontSize="10" fill="#6a6a6a">outcomes return through the same door</text>

        {/* facts into the composer, words back to the guard */}
        {arrow(660, 373, 702, 373, true)}
        {arrow(808, 312, 808, 340, true)}

        {/* watchdog observes */}
        <path d="M84 250 L84 200" fill="none" stroke="#000" strokeWidth="1" strokeDasharray="3 3" markerEnd="url(#tip)" />

        <text x="0" y="352" fontSize="10.5" fill="#6a6a6a">observes the machine,</text>
        <text x="0" y="368" fontSize="10.5" fill="#6a6a6a">never a record</text>

        <text x="446" y="440" fontSize="11" fill="#000" fontWeight="500">
          The composer is handed facts and hands back words.
        </text>
        <text x="446" y="458" fontSize="11" fill="#6a6a6a">
          It never reaches the record store, the clock, or a connector.
        </text>
      </svg>

      <div className="legend">
        <span><i className="swatch filled" /> owns the decision</span>
        <span><i className="swatch" /> deterministic</span>
        <span><i className="swatch dashed" /> advisory — cannot act on its own</span>
      </div>
    </div>
  )
}
