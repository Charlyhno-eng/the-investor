import type { KeyboardEvent, ReactNode } from "react";
import { Icon } from "./Icon";

export function TabList({
  id,
  label,
  value,
  tabs,
  dividerBefore,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  tabs: readonly (readonly [key: string, label: string, icon?: string])[];
  dividerBefore?: string;
  onChange: (value: string) => void;
}) {
  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    if (current < 0) return;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        next = (current + buttons.length - 1) % buttons.length;
        break;
      case "ArrowRight":
        next = (current + 1) % buttons.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = buttons.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    buttons[next].focus();
  }

  return (
    <div
      className="detail-tabs"
      role="tablist"
      aria-label={label}
      onKeyDown={moveFocus}
    >
      {tabs.map(([key, title, icon]) => (
        <button
          key={key}
          id={`${id}-tab-${key}`}
          type="button"
          className={key === dividerBefore ? "tab-group-start" : undefined}
          role="tab"
          aria-selected={value === key}
          aria-controls={`${id}-panel-${key}`}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
        >
          {icon && <Icon name={icon} size={16} />}
          {title}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({
  id,
  value,
  hidden,
  active = true,
  children,
}: {
  id: string;
  value: string;
  hidden?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      id={active ? `${id}-panel-${value}` : undefined}
      role={active ? "tabpanel" : undefined}
      aria-labelledby={active ? `${id}-tab-${value}` : undefined}
      tabIndex={active ? 0 : undefined}
      hidden={hidden}
    >
      {children}
    </div>
  );
}
