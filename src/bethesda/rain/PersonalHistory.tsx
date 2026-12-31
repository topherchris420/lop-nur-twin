import { useState } from "react";
import {
  positions,
  readHistory,
  recordPosition,
  type History,
  type Position,
} from "../../rain/curiosity/lineage";
import type { IndependentReply, SeatPacket } from "../../rain/curiosity/independent";
import type { Perspective } from "../../rain/meeting/perspectives";
import { Load, Packet } from "./StudyPackets";

export function OpenHistory({
  seat,
  open,
}: {
  seat: Perspective;
  open: (book: History) => void;
}) {
  const [pin, check] = useState("");
  return (
    <div className="is-stack">
      <label>
        Expected history digest, if held separately
        <input
          autoComplete="off"
          maxLength={64}
          value={pin}
          onChange={(e) => check(e.target.value)}
        />
      </label>
      <Load
        title={seat + " research history"}
        action="Read private history"
        apply={(text) => open(readHistory(text, seat, pin.trim() || undefined))}
      />
    </div>
  );
}

export function Timeline({ book }: { book: History }) {
  return (
    <div className="is-stack">
      <strong>
        {book.seat} · {book.entries.length} recorded positions
      </strong>
      <small>Current volume · {book.digest}</small>
      {book.previous && <small>Linked earlier volume · {book.previous}</small>}
      {book.entries
        .slice()
        .reverse()
        .map((item, i) => (
          <details key={item.reply} open={i === 0}>
            <summary>
              {item.topic} · {item.position}
            </summary>
            <p>{item.question}</p>
            <p className="is-quote">{item.conclusion}</p>
            <p>Would reconsider if · {item.falsifier}</p>
            <p>Review · {item.reason}</p>
            <small>
              {item.attribution} {item.model} · Reply {item.reply}
            </small>
            {item.basis && <p>Evidence reference · {item.basis}</p>}
          </details>
        ))}
    </div>
  );
}

export function PersonalHistory({
  packet,
  reply,
}: {
  packet: SeatPacket;
  reply?: IndependentReply;
}) {
  const [book, restore] = useState<History>(),
    [saved, store] = useState<History>(),
    [topic, name] = useState(""),
    [position, choose] = useState<Position>("proposed"),
    [reason, write] = useState(""),
    [basis, reference] = useState(""),
    [error, fail] = useState(false);
  return (
    <details>
      <summary>
        {packet.seat}’s private research history{saved ? " · entry ready" : ""}
      </summary>
      <div className="is-stack">
        <p>
          Open only your own history before answering. Leave it closed for an unaided
          reading. Entries and private notes stay out of your reply. A digest cannot
          establish authorship or the latest version.
        </p>
        {saved ? (
          <>
            <Timeline book={saved} />
            {book && saved.previous === book.digest && (
              <p>A new volume has started. Keep the prior file with this one.</p>
            )}
            <Packet
              label="Save updated history"
              name={packet.seat + "-history"}
              value={saved}
            />
            <p>
              In the Research Center, open the prototype bench to turn this entry into a
              detector.
            </p>
          </>
        ) : (
          <>
            {book ? (
              <>
                <Timeline book={book} />
                <button onClick={() => restore(undefined)}>Close earlier history</button>
              </>
            ) : (
              <OpenHistory
                seat={packet.seat}
                open={(b) => {
                  if (b.entries.some((entry) => entry.study === packet.brief.id))
                    throw new Error();
                  restore(b);
                }}
              />
            )}
            {reply ? (
              <>
                <h4>Record this sealed reply</h4>
                {book && (
                  <label>
                    Continue a research question
                    <select value={topic} onChange={(e) => name(e.target.value)}>
                      <option value="">New question</option>
                      {[...new Set(book.entries.map((e) => e.topic))].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Research topic
                  <input
                    value={topic}
                    maxLength={90}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <label>
                  My position
                  <select
                    value={position}
                    onChange={(e) => {
                      const p = positions.find((v) => v === e.target.value);
                      if (p) choose(p);
                    }}
                  >
                    {positions.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  What led to this position?
                  <textarea
                    maxLength={400}
                    rows={2}
                    value={reason}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <label>
                  Optional supporting record digest
                  <input
                    maxLength={64}
                    value={basis}
                    onChange={(e) => reference(e.target.value)}
                  />
                </label>
                <button
                  disabled={!topic.trim() || !reason.trim()}
                  onClick={() => {
                    try {
                      store(
                        recordPosition(
                          packet,
                          reply,
                          {
                            position,
                            topic: topic.trim(),
                            reason: reason.trim(),
                            basis: basis.trim() || null,
                          },
                          book,
                        ),
                      );
                      fail(false);
                    } catch {
                      fail(true);
                    }
                  }}
                >
                  Append private entry
                </button>
                {error && (
                  <p role="alert">
                    Check the study, visible text and any 64-character lowercase digest.
                    Each study can appear only once in the volume.
                  </p>
                )}
              </>
            ) : (
              <p>
                After sealing a reply you can add it to this history or begin a new one.
              </p>
            )}
          </>
        )}
      </div>
    </details>
  );
}
