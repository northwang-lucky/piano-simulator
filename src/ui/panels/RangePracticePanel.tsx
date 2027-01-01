import { useEffect, useMemo, useState } from "react";
import type { MeasureTimeline, ScoreTargetGroup } from "../../app/index.ts";
import type { RangePracticeDraft, RangePracticeRangeView } from "../model/types.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelButton } from "../components/PanelControls.tsx";
import { WoodSelect } from "../components/WoodSelect.tsx";
import {
  RANGE_SELECT_MENU_MAX_HEIGHT, applyRequestedRangeDraft, buildInitialRangeDraft, buildRangeBarOptions,
  buildRangeLoopNote, buildRangePracticeRangeView, buildRangeScopeNote, getRangeMaxBar,
  resolveInitialTimeSignatureText,
} from "../model/range-practice-view.ts";

export interface RangePracticePanelProps {
  /** 当前曲谱目标组：决定可选小节上限与区间内是否有可练习目标。 */
  readonly groups: readonly ScoreTargetGroup[];
  /** 曲谱速度图与拍号图：复用共享小节时间线算法，支持变速与变拍号。 */
  readonly timeline: MeasureTimeline;
  /** 曲谱显示名（范围说明中展示）。 */
  readonly scoreName?: string | null;
  /** 拍号文案覆盖（如「3/4 拍」），缺省读取曲谱初始拍号。 */
  readonly timeSignatureText?: string;
  /** 初始起始小节（1 起始），缺省为第 1 小节。 */
  readonly initialStartBar?: number;
  /** 初始结束小节（1 起始），缺省为第 min(4, maxBar) 小节。 */
  readonly initialEndBar?: number;
  /** 外部禁用态：禁用下拉选择与开始练习，保留取消出口。 */
  readonly disabled?: boolean;
  readonly onCancel: () => void;
  /** 点击「开始练习」回传已收敛的合法区间；切换到区间模式与定位由调用方执行。 */
  readonly onConfirm: (bounds: RangePracticeDraft) => void;
}

const ROW_START_TOP = 0;
const ROW_END_TOP = 76;
const NOTES_TOP = 160;
const NOTE_LINE_STEP = 24;

/** 区间练习设置面板（560×420，对齐 r21 设计 12.3 与 A-66/A-67：收敛后显示合法值，只用琥珀或普通说明）。 */
export function RangePracticePanel(props: RangePracticePanelProps) {
  const {
    groups, timeline, scoreName, timeSignatureText,
    initialStartBar, initialEndBar, disabled = false, onCancel, onConfirm,
  } = props;

  const maxBar = getRangeMaxBar(groups, timeline);
  const [draft, setDraft] = useState<RangePracticeDraft>(() => buildInitialRangeDraft({
    maxBar, initialStartBar, initialEndBar,
  }).draft);
  const [clampNotice, setClampNotice] = useState<string | null>(() => buildInitialRangeDraft({
    maxBar, initialStartBar, initialEndBar,
  }).clampNotice);

  // 曲谱或初始范围变化时重置草稿与提示，避免沿用上一首曲谱的小节号。
  useEffect(() => {
    const initial = buildInitialRangeDraft({ maxBar, initialStartBar, initialEndBar });
    setDraft(initial.draft);
    setClampNotice(initial.clampNotice);
  }, [maxBar, initialStartBar, initialEndBar]);

  const view: RangePracticeRangeView = buildRangePracticeRangeView({ draft, groups, timeline, clampNotice });
  const barOptions = useMemo(() => buildRangeBarOptions(view.maxBar), [view.maxBar]);
  const scopeTimeSignature = timeSignatureText ?? resolveInitialTimeSignatureText(timeline.timeSignatureMap);
  const loopNote = buildRangeLoopNote(view);
  const scopeNote = buildRangeScopeNote({ maxBar: view.maxBar, scoreName, timeSignatureText: scopeTimeSignature });

  const applySelection = (requestedStartBar: number, requestedEndBar: number): void => {
    const next = applyRequestedRangeDraft(requestedStartBar, requestedEndBar, view.maxBar);
    setDraft(next.draft);
    setClampNotice(next.clampNotice);
  };

  const handleConfirm = (): void => {
    if (!view.canStart) {
      return;
    }
    onConfirm({ startBar: view.startBar, endBar: view.endBar });
  };

  return (
    <ModalFrame
      width={560}
      height={420}
      title="区间练习"
      subtitle="只练习并判定所选小节区间内的目标组；弹完最后一组自动回到起始小节。"
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} width={120} />
          <PanelButton
            label="开始练习"
            variant="primary"
            disabled={disabled || !view.canStart}
            onClick={handleConfirm}
            width={132}
            title={view.canStart ? "按所选区间开始循环练习" : view.emptyNotice ?? undefined}
          />
        </>
      )}
    >
      <fieldset
        disabled={disabled}
        style={{ border: "none", padding: 0, margin: 0, position: "relative", height: 250 }}
      >
        <div className="panel-row range-practice-row" style={{ top: ROW_START_TOP }} data-range-row="start">
          <div className="range-practice-row-title">起始小节</div>
          <div className="range-practice-row-desc">区间第一组所在的小节</div>
          <div className="range-practice-row-select">
            <WoodSelect
              name="起始小节"
              options={barOptions}
              value={String(view.startBar)}
              onChange={(value) => applySelection(Number(value), draft.endBar)}
              menuMaxHeight={RANGE_SELECT_MENU_MAX_HEIGHT}
            />
          </div>
        </div>

        <div className="panel-row range-practice-row" style={{ top: ROW_END_TOP }} data-range-row="end">
          <div className="range-practice-row-title">结束小节</div>
          <div className="range-practice-row-desc">弹完这一小节的最后一组后回到起始小节</div>
          <div className="range-practice-row-select">
            <WoodSelect
              name="结束小节"
              options={barOptions}
              value={String(view.endBar)}
              onChange={(value) => applySelection(draft.startBar, Number(value))}
              menuMaxHeight={RANGE_SELECT_MENU_MAX_HEIGHT}
            />
          </div>
        </div>

        <div className="range-practice-notes" style={{ top: NOTES_TOP }}>
          <div className="range-practice-note-line" style={{ top: 0 }} data-range-note="loop">
            {loopNote}
          </div>
          <div
            className="range-practice-note-line"
            style={{ top: NOTE_LINE_STEP }}
            data-range-note="scope"
          >
            {scopeNote}
          </div>
          {view.clampNotice !== null && (
            <div
              className="range-practice-note-line range-practice-clamp-note"
              style={{ top: NOTE_LINE_STEP * 2 }}
              data-range-note="clamp"
              role="status"
            >
              {view.clampNotice}
            </div>
          )}
          {view.emptyNotice !== null && (
            <div
              className="range-practice-note-line range-practice-clamp-note"
              style={{ top: view.clampNotice !== null ? NOTE_LINE_STEP * 2 + 20 : NOTE_LINE_STEP * 2 }}
              data-range-note="empty"
              role="status"
            >
              {view.emptyNotice}
            </div>
          )}
        </div>
      </fieldset>
    </ModalFrame>
  );
}
