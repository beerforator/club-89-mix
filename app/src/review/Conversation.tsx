import { useLayoutEffect, useRef, useState } from "react";
import { Icon20TargetOutline, Icon24ArrowUpOutline, Icon24PenOutline } from "@vkontakte/icons";
import { messageLimit, type Message, type Note, type Thread } from "./client";

type Props = {
  thread: Thread;
  draft: Message;
  onChange: (message: Message) => void;
  onSend: () => void;
  onEdit: (message: Message | Note) => void;
  onLocate: () => void;
  saving: boolean;
  error: string;
  needsName: boolean;
};

function Bubble({ message, edit, saving }: {
  message: Message | Note;
  edit: Props["onEdit"];
  saving: boolean;
}) {
  if ("deleted" in message && message.deleted) {
    return <p className="review-removed">Комментарий удалён</p>;
  }
  return <article className={"review-bubble" + (message.mine ? " own" : "")}>
    <strong>{message.author}</strong>
    {message.mine && <button aria-label="Изменить" disabled={saving} onClick={() => edit(message)}>
      <Icon24PenOutline width={16} height={16} aria-hidden />
    </button>}
    <p>{message.body}</p>
  </article>;
}

export function Conversation({thread, draft, onChange, onSend, onEdit, onLocate, saving, error, needsName}: Props) {
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const nearEnd = useRef(false);
  const [showLatest,setShowLatest] = useState(false);
  const last = thread.replies.at(-1);
  const lastId = useRef(last?.id);
  function measure() {
    const el = log.current!;
    nearEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    setShowLatest(!nearEnd.current);
  }

  useLayoutEffect(() => {
    const field = input.current!;
    field.style.height = "auto";
    field.style.height = field.scrollHeight + 2 + "px";
  }, [draft.body]);

  useLayoutEffect(() => {
    // Always open on the original comment, even if it takes several screens.
    const el = log.current!;
    if (last && last.id !== lastId.current && (last.mine || nearEnd.current)) el.scrollTop = el.scrollHeight;
    lastId.current = last?.id;
    measure();
  }, [last?.id, last?.mine,thread.revision]);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(log.current!);
    return () => observer.disconnect();
  },[]);

  return <>
    <button className="review-link" onClick={onLocate} disabled={saving}>
      <Icon20TargetOutline aria-hidden />Показать на экране
    </button>
    <div className="review-history">
      <div className="review-log" role="log" aria-label="Сообщения" tabIndex={0} ref={log} onScroll={measure}>
        <Bubble message={thread} edit={onEdit} saving={saving} />
        {thread.replies.map(reply => <Bubble key={reply.id} message={reply} edit={onEdit} saving={saving} />)}
      </div>
      {last && showLatest && <button className="review-latest" aria-label="К последнему ответу"
        onClick={() => {const el = log.current!; el.scrollTop = el.scrollHeight; el.focus({preventScroll:true});}}>
        <Icon24ArrowUpOutline aria-hidden />
      </button>}
    </div>
    <form className="review-compose" onSubmit={e => {
      e.preventDefault();
      if (draft.body.trim() && (!needsName || draft.author.trim())) onSend();
    }}>
      {error && <p role="alert">{error}</p>}
      {needsName && <input aria-label="Ваше имя" placeholder="Ваше имя" autoComplete="name"
        required maxLength={48} value={draft.author} readOnly={saving}
        onChange={e => onChange({...draft,author:e.target.value})} />}
      <div>
        <textarea aria-label="Ответ" placeholder="Написать ответ" rows={1} ref={input}
          required maxLength={messageLimit} value={draft.body} readOnly={saving}
          onChange={e => onChange({...draft,body:e.target.value})} />
        <button className="review-send" aria-label="Отправить ответ"
          disabled={saving || !draft.body.trim() || (needsName && !draft.author.trim())}>
          <Icon24ArrowUpOutline aria-hidden />
        </button>
      </div>
    </form>
  </>;
}
