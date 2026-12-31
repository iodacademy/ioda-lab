"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Callout } from "@/shared/ui";
import { getPayrollAttachment } from "../content";
import type {
  PayrollInboxMessage,
  PayrollInboxTag,
  PayrollTicketAttachment,
} from "../types";
import { SideDrawer } from "./SideDrawer";
import styles from "../styles/payroll.module.css";

export interface InboxDrawerProps {
  open: boolean;
  caseId: string;
  messages: ReadonlyArray<PayrollInboxMessage>;
  periodLabel: string;
  onMarkSenderRead?: (sender: string) => void;
  onOpenAttachment?: (
    attachment: PayrollTicketAttachment,
    senderName: string,
    senderRole: string
  ) => void;
  onClose: () => void;
}

const TAG_META: Record<
  PayrollInboxTag,
  { label: string; tone: "brand" | "success" | "warning" | "danger" | "info" | "neutral" }
> = {
  memo: { label: "Memo", tone: "brand" },
  konfirmasi: { label: "Konfirmasi", tone: "success" },
  keluhan: { label: "Keluhan", tone: "danger" },
  koreksi: { label: "Koreksi", tone: "warning" },
  approval: { label: "Approval", tone: "info" },
  sistem: { label: "Sistem", tone: "neutral" },
};

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Pak|Bu|Mbak|Mas)\s+/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function InboxDrawer({
  open,
  caseId,
  messages,
  periodLabel,
  onMarkSenderRead,
  onOpenAttachment,
  onClose,
}: InboxDrawerProps) {
  const threads = useMemo(() => {
    const map = new Map<
      string,
      {
        sender: string;
        senderRole: string;
        items: PayrollInboxMessage[];
        unreadCount: number;
        latest: PayrollInboxMessage;
      }
    >();

    for (const msg of messages) {
      const existing = map.get(msg.sender);
      if (!existing) {
        map.set(msg.sender, {
          sender: msg.sender,
          senderRole: msg.senderRole,
          items: [msg],
          unreadCount: msg.read ? 0 : 1,
          latest: msg,
        });
      } else {
        existing.items.push(msg);
        if (!msg.read) existing.unreadCount += 1;
        existing.latest = msg;
      }
    }

    return Array.from(map.values()).reverse();
  }, [messages]);

  const [selectedSender, setSelectedSender] = useState<string>("");
  const threadPaneRef = useRef<HTMLDivElement>(null);

  const handleSelectSender = (sender: string) => {
    setSelectedSender(sender);
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 768px)").matches
    ) {
      window.requestAnimationFrame(() => {
        const prefersReduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        threadPaneRef.current?.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "start",
        });
      });
    }
  };

  const activeThread =
    threads.find((t) => t.sender === selectedSender) ?? threads[0] ?? null;
  const activeSender = activeThread?.sender ?? "";
  const activeUnread = activeThread?.unreadCount ?? 0;

  useEffect(() => {
    if (!open || !activeSender || activeUnread === 0) return;
    onMarkSenderRead?.(activeSender);
  }, [open, activeSender, activeUnread, onMarkSenderRead]);

  const totalUnread = messages.filter((m) => !m.read).length;

  return (
    <SideDrawer
      open={open}
      title="Kotak masuk"
      subtitle={`Periode ${periodLabel} · ${totalUnread > 0 ? `${totalUnread} belum dibaca` : "Semua pesan sudah dibaca"}`}
      onClose={onClose}
    >
      {threads.length === 0 ? (
        <Callout tone="info" title="Belum ada pesan">
          Memo permintaan, konfirmasi pengirim, keluhan, koreksi Bu Ratna, dan
          notifikasi approval akan muncul di sini saat kamu membuka langkah
          hitung.
        </Callout>
      ) : (
        <div className={styles.inboxLayout} data-tour="inbox-drawer-content">
          <div className={styles.inboxSenderColumn}>
            <div className={styles.inboxSenderMeta}>
              <span className={styles.overlineText}>
                Pengirim ({threads.length})
              </span>
              {threads.length > 3 ? (
                <span className={styles.inboxScrollHint}>
                  Geser daftar bila pengirim belum terlihat semua.
                </span>
              ) : null}
            </div>
            <ul
              className={styles.inboxSenderList}
              aria-label="Daftar pengirim pesan"
            >
              {threads.map((thread) => {
                const isSelected = activeThread?.sender === thread.sender;
                return (
                  <li key={thread.sender}>
                    <button
                      type="button"
                      className={`${styles.inboxSenderBtn} ${
                        isSelected ? styles.inboxSenderBtnActive : ""
                      }`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectSender(thread.sender)}
                    >
                      <span className={styles.inboxAvatar} aria-hidden="true">
                        {getInitials(thread.sender)}
                      </span>
                      <span className={styles.inboxSenderText}>
                        <span className={styles.inboxSenderTop}>
                          <strong className={styles.cellTitle}>
                            {thread.sender}
                          </strong>
                          {thread.unreadCount > 0 ? (
                            <span
                              className={styles.inboxUnreadDot}
                              aria-label={`${thread.unreadCount} belum dibaca`}
                            >
                              {thread.unreadCount}
                            </span>
                          ) : null}
                        </span>
                        <span className={styles.captionText}>
                          {thread.senderRole || "Pesan"}
                        </span>
                        <span className={styles.inboxSnippet}>
                          {thread.latest.lines[0] ?? ""}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div ref={threadPaneRef} className={styles.inboxThreadPane}>
            {activeThread ? (
              <>
                <div className={styles.inboxThreadHeader}>
                  <strong className={styles.cardTitle}>
                    {activeThread.sender}
                  </strong>
                  <span className={styles.captionText}>
                    {activeThread.senderRole}
                  </span>
                </div>
                <ul className={styles.inboxMsgList}>
                  {activeThread.items.map((msg) => {
                    const meta = TAG_META[msg.tag] ?? TAG_META.sistem;
                    const attachment =
                      msg.tag === "memo" && msg.ticketCode && onOpenAttachment
                        ? getPayrollAttachment(caseId, msg.ticketCode)
                        : undefined;
                    return (
                      <li key={msg.id} className={styles.inboxMsgCard}>
                        <div className={styles.inboxMsgMeta}>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                          {msg.ticketCode ? (
                            <span
                              className={`${styles.captionText} ${styles.monoText}`}
                            >
                              {msg.ticketCode}
                            </span>
                          ) : null}
                          <span className={styles.captionText}>
                            {msg.timestampLabel}
                          </span>
                        </div>
                        <div className={styles.inboxMsgBody}>
                          {msg.lines.map((line, i) => (
                            <p key={i} className={styles.bodyText}>
                              {line}
                            </p>
                          ))}
                          {attachment && onOpenAttachment ? (
                            <div>
                              <button
                                type="button"
                                className={styles.attachmentBtn}
                                onClick={() =>
                                  onOpenAttachment(
                                    attachment,
                                    msg.sender,
                                    msg.senderRole
                                  )
                                }
                              >
                                <i
                                  className={
                                    attachment.kind === "pdf"
                                      ? "fa-regular fa-file-pdf"
                                      : "fa-regular fa-file-excel"
                                  }
                                  aria-hidden="true"
                                />
                                <span className={styles.wrapText}>
                                  {attachment.filename}
                                </span>
                                <Badge
                                  tone={
                                    attachment.kind === "pdf"
                                      ? "danger"
                                      : "success"
                                  }
                                >
                                  {attachment.kind.toUpperCase()}
                                </Badge>
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : null}
          </div>
        </div>
      )}
    </SideDrawer>
  );
}
