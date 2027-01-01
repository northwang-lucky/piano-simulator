import { AppActionType, AppPhase, FollowMode, ScoreTransportStatus, getActionAvailability } from "../../app/index.ts";
import { SustainMode } from "../../core/index.ts";
import type { AppState } from "../../app/index.ts";
import {
  BAR2_BUTTON_HEIGHT, BAR2_BUTTON_TOP, BAR2_BUTTON_WIDTH, BAR2_DIVIDER_HEIGHT, BAR2_DIVIDER_TOP,
  BAR2_DIVIDER_WIDTH, BAR2_DIVIDER_X, BAR2_HINT_TOP, BAR2_MODE_SLOT_X, BAR2_TOOL_SLOT_X,
  formatTimeSeconds, getBar2RangeChipPosition, resolveBar2Hint,
} from "../model/layout.ts";
import type { WindowLayout } from "../model/layout.ts";
import { ModalKind } from "../model/types.ts";
import type { AssistSettingsState } from "../model/types.ts";
import { RoundButton } from "./RoundButton.tsx";
import { RangeChip } from "./RangeChip.tsx";

export interface ControlBarsProps {
  readonly layout: WindowLayout;
  readonly appState: AppState;
  readonly scoreTitle: string | null;
  readonly scoreSubtitle: string;
  readonly sessionStatus: ScoreTransportStatus;
  readonly followMode: FollowMode;
  readonly progressRatio: number | null;
  readonly currentSeconds: number;
  readonly totalSeconds: number;
  readonly leftRangeText: string;
  readonly rightRangeText: string;
  readonly leftAuto: boolean;
  readonly rightAuto: boolean;
  readonly overlap: boolean;
  readonly hintFull: string;
  readonly hintShort: string;
  readonly assist: AssistSettingsState;
  readonly recordingActive: boolean;
  readonly recordingSeconds: number;
  readonly onToggleRecording: () => void;
  readonly onOpenLibrary: () => void;
  readonly onOpenModal: (kind: ModalKind) => void;
  readonly onRequestRemoveScore: () => void;
  readonly onStartOrResume: () => void;
  readonly onPause: () => void;
  readonly onRestart: () => void;
  readonly onSetFollowMode: (mode: FollowMode) => void;
  /** 点击「区间练习」入口：默认打开 ModalKind.RangePractice 设置弹窗，第二阶段可覆写为控制器动作。 */
  readonly onOpenRangePractice?: () => void;
  /** 倒计时中点击「暂停」的取消回调；未提供时回落到 onPause，由控制器把倒计时暂停路由到取消。 */
  readonly onCancelCountdown?: () => void;
}

/** 控制横梁一与横梁二：木质面板、黄铜铭牌、圆形按钮、右对齐音区牌与自适应提示文案。 */
export function ControlBars(props: ControlBarsProps) {
  const {
    layout, appState, scoreTitle, scoreSubtitle, sessionStatus, followMode,
    progressRatio, currentSeconds, totalSeconds, leftRangeText, rightRangeText, leftAuto, rightAuto, overlap,
    hintFull, hintShort, assist, recordingActive, recordingSeconds,
    onToggleRecording, onOpenLibrary, onOpenModal, onRequestRemoveScore,
    onStartOrResume, onPause, onRestart, onSetFollowMode,
    onOpenRangePractice, onCancelCountdown,
  } = props;

  const barW = layout.keysW;
  const canLoad = getActionAvailability(appState, AppActionType.LoadScore)[1];
  const canOpenRemove = getActionAvailability(appState, AppActionType.OpenRemoveScoreConfirm)[1];
  const canStart = getActionAvailability(appState, AppActionType.StartScore)[1];
  const scoreLoaded = appState.scoreLoaded;
  const countdownActive = appState.phase === AppPhase.ScoreCountdown;
  const modeDisabled = !scoreLoaded || appState.replayActive || recordingActive;
  const playDisabled = !scoreLoaded || appState.replayActive || countdownActive
    || sessionStatus === ScoreTransportStatus.Playing || !canStart;
  // 倒计时期间「暂停」保留为取消入口，不按普通暂停禁用。
  const pauseDisabled = !scoreLoaded || appState.replayActive
    || (!countdownActive && sessionStatus !== ScoreTransportStatus.Playing);
  const restartDisabled = !scoreLoaded || appState.replayActive || countdownActive;
  const removeDisabled = !canOpenRemove;
  // 录制中允许再次点击停止录制；未录制时按 StartRecording 可用性禁用（回放中、导出中、有未保存录音）。
  const recordDisabled = !recordingActive && !getActionAvailability(appState, AppActionType.StartRecording)[1];
  const assistAny = assist.transpose || assist.sustainMode !== SustainMode.Off || assist.autoBlack || assist.autoReplace
    || assist.autoKeyVelocity;

  const plateW = 178;
  const btnX = 12 + plateW + 12;
  const timeRelX = barW - 12 - 101;
  const railX = btnX + 360 + 24;
  const railW = Math.max(40, timeRelX - 16 - railX);
  const progress = progressRatio ?? 0;
  const fillW = Math.round(railW * progress);
  const progressLocked = appState.replayActive;

  // 横梁二八个按钮固定 72×66，录制计时写进标签不再加宽按钮（与 r21 设计 12.1 一致）。
  const recW = BAR2_BUTTON_WIDTH;
  const recTimerText = recordingActive ? formatTimeSeconds(recordingSeconds) : null;
  const chipPos = getBar2RangeChipPosition(barW);
  const chipRightX = chipPos.rightX;
  const chipLeftX = chipPos.leftX;
  const hint = resolveBar2Hint(barW, hintFull, hintShort);
  const playLabel = sessionStatus === ScoreTransportStatus.Stopped ? "播放" : "继续";

  const handlePauseClick = (): void => {
    if (countdownActive && onCancelCountdown !== undefined) {
      onCancelCountdown();
      return;
    }
    onPause();
  };

  const handleOpenRangePractice = (): void => {
    if (onOpenRangePractice !== undefined) {
      onOpenRangePractice();
      return;
    }
    onOpenModal(ModalKind.RangePractice);
  };

  return (
    <>
      <div
        className="control-bar wood-panel-bar1"
        style={{ position: "absolute", left: layout.side, top: layout.bar1Y, width: barW, height: layout.barH }}
        data-region="bar1"
      >
        <div className="nameplate" style={{ position: "absolute", left: 12, top: 10, width: plateW, height: 56 }}>
          <span className="nameplate-rivet nameplate-rivet-left" />
          <span className="nameplate-rivet nameplate-rivet-right" />
          <div className="nameplate-title" title={scoreTitle ?? "未加载曲谱"}>{scoreTitle ?? "未加载曲谱"}</div>
          <div className="nameplate-subtitle" title={scoreSubtitle}>{scoreSubtitle}</div>
        </div>

        <div style={{ position: "absolute", left: btnX, top: 8 }}>
          <div style={{ position: "absolute", left: 0, top: 0 }}>
            <RoundButton label="更换曲谱" icon="score" disabled={!canLoad} onClick={() => onOpenModal(ModalKind.Import)} />
          </div>
          <div style={{ position: "absolute", left: 72, top: 0 }}>
            <RoundButton label="移除曲谱" icon="eject" disabled={removeDisabled} onClick={onRequestRemoveScore} />
          </div>
          <div style={{ position: "absolute", left: 144, top: 0 }}>
            <RoundButton
              label={playLabel}
              icon="play"
              primary={scoreLoaded && !playDisabled}
              disabled={playDisabled}
              onClick={onStartOrResume}
              title="播放 / 继续曲谱跟弹"
            />
          </div>
          <div style={{ position: "absolute", left: 216, top: 0 }}>
            <RoundButton
              label="暂停"
              icon="pause"
              disabled={pauseDisabled}
              onClick={handlePauseClick}
              title={countdownActive ? "取消倒计时" : "暂停曲谱"}
            />
          </div>
          <div style={{ position: "absolute", left: 288, top: 0 }}>
            <RoundButton label="重新开始" icon="restart" disabled={restartDisabled} onClick={onRestart} />
          </div>
        </div>

        <div
          className={`progress-rail ${progressLocked ? "is-locked" : ""}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          style={{ position: "absolute", left: railX, top: 34, width: railW, height: 8 }}
        >
          {progressRatio !== null && (
            <div className="progress-fill" style={{ width: fillW }} />
          )}
        </div>
        {progressRatio !== null && (
          <div
            className={`progress-bead ${progressLocked ? "is-locked" : ""}`}
            style={{ position: "absolute", left: railX + fillW - 12, top: 26, width: 24, height: 24 }}
          />
        )}
        <div
          className="silk-text mono-text progress-time"
          style={{ position: "absolute", left: timeRelX, top: 30, width: 104 }}
          data-progress-time="true"
        >
          {`${formatTimeSeconds(currentSeconds)} / ${formatTimeSeconds(totalSeconds)}`}
        </div>
        {progressLocked && (
          <div className="silk-text" style={{ position: "absolute", left: railX, top: 52, fontSize: 12 }}>曲谱控制已锁定</div>
        )}
      </div>

      <div
        className="control-bar wood-panel-bar2"
        style={{ position: "absolute", left: layout.side, top: layout.bar2Y, width: barW, height: layout.barH }}
        data-region="bar2"
      >
        <div
          className="bar2-divider"
          style={{
            position: "absolute",
            left: BAR2_DIVIDER_X,
            top: BAR2_DIVIDER_TOP,
            width: BAR2_DIVIDER_WIDTH,
            height: BAR2_DIVIDER_HEIGHT,
          }}
          aria-hidden="true"
          data-region="bar2-divider"
        />
        <div style={{ position: "absolute", left: 0, top: BAR2_BUTTON_TOP, width: barW, height: BAR2_BUTTON_HEIGHT }}>
          <div style={{ position: "absolute", left: BAR2_MODE_SLOT_X[0], top: 0 }}>
            <RoundButton
              label="自动演奏"
              icon="autoPlay"
              width={BAR2_BUTTON_WIDTH}
              stateRing
              on={scoreLoaded && followMode === FollowMode.Auto}
              disabled={modeDisabled}
              onClick={() => onSetFollowMode(FollowMode.Auto)}
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_MODE_SLOT_X[1], top: 0 }}>
            <RoundButton
              label="自由跟弹"
              icon="note"
              width={BAR2_BUTTON_WIDTH}
              stateRing
              on={scoreLoaded && followMode === FollowMode.Free}
              disabled={modeDisabled}
              onClick={() => onSetFollowMode(FollowMode.Free)}
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_MODE_SLOT_X[2], top: 0 }}>
            <RoundButton
              label="等待模式"
              icon="clock"
              width={BAR2_BUTTON_WIDTH}
              stateRing
              on={scoreLoaded && followMode === FollowMode.Wait}
              disabled={modeDisabled}
              onClick={() => onSetFollowMode(FollowMode.Wait)}
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_MODE_SLOT_X[3], top: 0 }}>
            <RoundButton
              label="区间练习"
              icon="rangeLoop"
              width={BAR2_BUTTON_WIDTH}
              stateRing
              on={scoreLoaded && followMode === FollowMode.Range}
              disabled={modeDisabled}
              onClick={handleOpenRangePractice}
              title="选择起止小节并进入区间循环练习"
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_TOOL_SLOT_X[0], top: 0 }}>
            <RoundButton
              label={recTimerText !== null ? `录制 ${recTimerText}` : "录制"}
              icon="record"
              width={recW}
              stateRing
              on={recordingActive}
              ledColor="var(--state-led-record)"
              disabled={recordDisabled}
              onClick={onToggleRecording}
              title={recordingActive ? "停止录制并进入命名保存" : "开始现场录制（只记录音符与踏板事件）"}
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_TOOL_SLOT_X[1], top: 0 }}>
            <RoundButton
              label="录音记录"
              icon="list"
              width={BAR2_BUTTON_WIDTH}
              onClick={onOpenLibrary}
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_TOOL_SLOT_X[2], top: 0 }}>
            <RoundButton
              label="辅助功能"
              icon="assist"
              width={BAR2_BUTTON_WIDTH}
              stateRing
              on={assistAny}
              disabled={appState.replayActive}
              onClick={() => onOpenModal(ModalKind.Assist)}
            />
          </div>
          <div style={{ position: "absolute", left: BAR2_TOOL_SLOT_X[3], top: 0 }}>
            <RoundButton
              label="按键映射"
              icon="keyboard"
              width={BAR2_BUTTON_WIDTH}
              disabled={appState.replayActive}
              onClick={() => onOpenModal(ModalKind.Mapping)}
            />
          </div>

          {hint.text !== "" && (
            <div
              className="silk-text bar-hint"
              style={{ position: "absolute", left: hint.x, top: BAR2_HINT_TOP - BAR2_BUTTON_TOP, maxWidth: hint.width }}
            >
              {hint.text}
            </div>
          )}

          <div style={{ position: "absolute", left: chipLeftX, top: 0 }}>
            <RangeChip
              handLabel="左手"
              rangeText={leftRangeText}
              auto={leftAuto}
              overlap={overlap}
              color="var(--region-left)"
              disabled={appState.replayActive}
            />
          </div>
          <div style={{ position: "absolute", left: chipRightX, top: 0 }}>
            <RangeChip
              handLabel="右手"
              rangeText={rightRangeText}
              auto={rightAuto}
              overlap={overlap}
              color="var(--region-right)"
              disabled={appState.replayActive}
            />
          </div>
        </div>
      </div>
    </>
  );
}
