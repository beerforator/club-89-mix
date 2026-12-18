import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Icon24ChevronRight,
  Icon24Cancel,
  Icon24LikeOutline,
  Icon24Like,
  Icon28HomeOutline,
  Icon28PlaneOutline,
  Icon28PictureStackOutline,
  Icon28ListCheckOutline,
  Icon24ClockOutline,
  Icon28UserOutline,
  Icon24Search,
  Icon24Filter,
  Icon24CameraOutline,
  Icon24ArrowLeftOutline,
  Icon24Add,
  Icon24DocumentTextOutline,
  Icon24SunOutline,
  Icon24Moon,
} from "@vkontakte/icons";
export const icons = {
  home: Icon28HomeOutline,
  places: Icon28PlaneOutline,
  feed: Icon28PictureStackOutline,
  tasks: Icon28ListCheckOutline,
  clock: Icon24ClockOutline,
  profile: Icon28UserOutline,
  heart: Icon24LikeOutline,
  heartFilled: Icon24Like,
  arrow: Icon24ChevronRight,
  close: Icon24Cancel,
  search: Icon24Search,
  filter: Icon24Filter,
  camera: Icon24CameraOutline,
  back: Icon24ArrowLeftOutline,
  plus: Icon24Add,
  form: Icon24DocumentTextOutline,
  sun: Icon24SunOutline,
  moon: Icon24Moon,
};
export function Icon({
  name,
  className = "",
}: {
  name: keyof typeof icons;
  className?: string;
}) {
  const Component = icons[name];
  return (
    <span aria-hidden="true" className={"icon " + className}>
      <Component />
    </span>
  );
}
export const go = (path: string) => {
  if (history.state?.club89Sheet) {
    const { club89Sheet: _sheet, ...state } = history.state;
    // A destination opened from a sheet replaces its temporary history entry.
    history.replaceState(state, "", "#" + path);
    dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  location.hash = path;
};
export function Action({
  children,
  onClick,
  secondary = false,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      className={secondary ? "secondary" : "primary"}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Avatar({ person, className }: { person?: string; className: string }) {
  const [failed, setFailed] = useState("");
  const src = person === "demo-8" ? "/images/figma/camp.webp" : `/images/demo-avatars/${person}.jpg`;
  return <span className={`portrait ${className}`} aria-hidden="true" data-person={person}>
    {person && failed !== src
      ? <img alt="" src={src} onError={() => setFailed(src)} />
      : <Icon name="profile" />}
  </span>;
}
export function Photo({
  image,
  name,
  large = false,
}: {
  image: string;
  name: string;
  large?: boolean;
}) {
  const [failed, fail] = useState("");
  return image && failed !== image ? (
    <img
      className={"photo" + (large ? " large" : "")}
      src={image}
      onError={() => fail(image)}
      alt={name}
      loading={large ? "eager" : "lazy"}
      decoding="async"
    />
  ) : (
    <div
      className={"photo no-photo" + (large ? " large" : "")}
      aria-label="Фотография пока не передана"
    >
      <Icon name="camera" />
      <span>Нет фотографии</span>
    </div>
  );
}
export function Title({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="page-title">
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
  );
}
export function Section({
  title,
  link,
  label = "Все",
}: {
  title: string;
  link?: string;
  label?: string;
}) {
  return (
    <div className="section-title">
      <h2>{title}</h2>
      {link && (
        <a href={"#" + link}>
          {label}
          <Icon name="arrow" />
        </a>
      )}
    </div>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Icon name="places" />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
export function RegionProgress({ count }: { count: number }) {
  const progress = Math.max(0, Math.min(100, count * 100 / 89)) + "%";
  return (
    <section
      className="region-progress"
      aria-label={`Посещено регионов: ${count} из 89`}
    >
      <p>Количество посещённых регионов:</p>
      <div className="region-track">
        <div className="region-fill" style={{width: progress}} />
        <span className="region-count" style={{left: `clamp(var(--marker-size) / 2, ${progress}, 100% - var(--marker-size) / 2)`}}>{count}</span>
        {count < 81 && <b>89</b>}
      </div>
    </section>
  );
}
export function Sheet({
  title,
  heading,
  onClose,
  children,
  fullScreen = false,
}: {
  title: string;
  heading?: ReactNode;
  onClose: () => void;
  children: ReactNode | ((close: () => void) => ReactNode);
  fullScreen?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  const navigation = useRef<{ marker: string; generation: number; popped: boolean; requested: boolean } | null>(null);
  closeRef.current = onClose;
  const dismiss = () => {
    const nav = navigation.current;
    if (nav && !nav.popped && history.state?.club89Sheet === nav.marker) {
      if (!nav.requested) { nav.requested = true; history.back(); }
    } else closeRef.current();
  };
  useEffect(() => {
    const d = ref.current!;
    const prev = document.activeElement as HTMLElement | null;
    d.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const nav = navigation.current ||= { marker: crypto.randomUUID(), generation: 0, popped: false, requested: false };
    const generation = ++nav.generation;
    if (generation === 1) history.pushState({ ...history.state, club89Sheet: nav.marker }, "");
    const back = () => { nav.popped = true; closeRef.current(); };
    addEventListener("popstate", back);
    return () => {
      removeEventListener("popstate", back);
      // StrictMode immediately reopens the same effect; retain its one entry.
      queueMicrotask(() => {
        if (nav.generation === generation && !nav.popped && history.state?.club89Sheet === nav.marker) history.back();
      });
      document.body.style.overflow = old;
      d.close();
      prev?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={fullScreen ? "sheet full-screen" : "sheet"}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect();
          if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right)
            dismiss();
        }
      }}
    >
      <button
        className="icon-button sheet-close"
        aria-label="Закрыть"
        onClick={dismiss}
      >
        <Icon name="close" />
      </button>
      {!fullScreen && (
        <button type="button" className="sheet-handle" aria-label="Скрыть окно" onClick={dismiss} />
      )}
      <h2>{heading ?? title}</h2>
      {typeof children === "function" ? children(dismiss) : children}
    </dialog>
  );
}

export function plural(n: number, forms: [string, string, string]) {
  const x = Math.abs(n) % 100,
    y = x % 10;
  return x >= 11 && x <= 19
    ? forms[2]
    : y === 1
      ? forms[0]
      : y >= 2 && y <= 4
        ? forms[1]
        : forms[2];
}
