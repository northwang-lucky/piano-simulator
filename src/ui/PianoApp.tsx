import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./styles/studio.css";
import {
  Hand, MIDI_MAX, MIDI_MIN, SustainMode, getEffectiveWindow, midiToNoteName, resolvePitchToCode,
} from "../core/index.ts";
import type { RuntimeAlignment, SavedMapping } from "../core/index.ts";
import { FollowMode, ScoreTransportStatus } from "../app/index.ts";
import { loadMappingPreferences, saveMappingPreferences } from "../storage/index.ts";
import { useWindowSize } from "./hooks/use-window-size.ts";
import { usePianoAudio } from "./hooks/use-piano-audio.ts";
import { useLivePerformance } from "./hooks/use-live-performance.ts";
import type { LiveVoiceEvent } from "./hooks/use-live-performance.ts";
import { useScoreController } from "./hooks/use-score-controller.ts";
import { useRecordingDb } from "./hooks/use-recording-db.ts";
import { useRecorderFlow } from "./hooks/use-recorder-flow.ts";
import { useReplayController } from "./hooks/use-replay-controller.ts";
import { useRecordLibrary } from "./hooks/use-record-library.ts";
import { MIN_WINDOW_HEIGHT, MIN_WINDOW_WIDTH, computeWindowLayout, formatTimeSeconds } from "./model/layout.ts";
import { codeToShortLabel, doWindowsOverlap, handWindowRangeText } from "./model/labels.ts";
import { ModalKind } from "./model/types.ts";
import type { AssistSettingsState, KeyVisualState, ScreenHintCard } from "./model/types.ts";
import { ControlBars } from "./components/ControlBars.tsx";
import { PianoKeyboard } from "./components/PianoKeyboard.tsx";
import { ScoreScreen } from "./components/ScoreScreen.tsx";
import { AssistStatusBar } from "./components/AssistStatusBar.tsx";
import type { AssistStatusItem } from "./components/AssistStatusBar.tsx";
import { StageCOverlays } from "./components/StageCOverlays.tsx";
import { ImportScorePanel } from "./panels/ImportScorePanel.tsx";
import { TrackSelectPanel } from "./panels/TrackSelectPanel.tsx";
import { SplitPointPanel } from "./panels/SplitPointPanel.tsx";
import { RemoveScorePanel } from "./panels/RemoveScorePanel.tsx";
import { ParseErrorPanel } from "./panels/ParseErrorPanel.tsx";
import { AssistPanel } from "./panels/AssistPanel.tsx";
import { MappingPanel } from "./panels/MappingPanel.tsx";
import { WindowTooSmallScreen } from "./screens/WindowTooSmallScreen.tsx";
import { AudioBlockedScreen } from "./screens/AudioBlockedScreen.tsx";
import { MiniButton } from "./components/PanelControls.tsx";

const ZERO_ALIGNMENT: RuntimeAlignment = { left: 0, right: 0 };
const BLUR_NOTICE_MS = 3200;

const OVERLAP_HINT_CARD: ScreenHintCard = {
  title: "音区重叠",
  lines: [
    "保留当前设置，系统不自动纠正",
    "目标仍按轨道分配或分割点决定由哪只手演奏",
    "按分配结果只触发一次，不会重复发声",
  ],
  tone: "info",
};

/** 钢琴模拟器前端主入口：组装 core/app/audio/storage/export 接口与 r20 界面。 */
export function PianoApp() {
  const windowSize = useWindowSize();
  const layout = computeWindowLayout(windowSize.width, windowSize.height);
  const audio = usePianoAudio();

  const [mapping, setMapping] = useState<SavedMapping>(() => loadMappingPreferences());
  const [assistSettings, setAssistSettings] = useState<AssistSettingsState>({
    transpose: false,
    sustainMode: SustainMode.Off,
    autoBlack: false,
    autoReplace: false,
  });

  const liveBridgeRef = useRef({
    onStruck: (_pitch: number) => undefined as void,
    onReleased: (_pitch: number) => undefined as void,
    releaseAll: () => undefined as void,
  });
  const voiceBridgeRef = useRef({
    onVoice: (_event: LiveVoiceEvent) => undefined as void,
    onPedal: (_down: boolean) => undefined as void,
  });
  const openLibraryBridgeRef = useRef((): void => undefined);
  const playBlockedRef = useRef(false);
  const captureActiveRef = useRef(false);

  const score = useScoreController({
    audioCurrentTime: () => audio.contextRef.current?.currentTime ?? performance.now() / 1000,
    screenHeight: layout.screenH,
    onClearLiveForSessionChange: () => liveBridgeRef.current.releaseAll(),
  });
  const dbCtl = useRecordingDb();

  const windowTooSmall = windowSize.width < MIN_WINDOW_WIDTH || windowSize.height < MIN_WINDOW_HEIGHT;
  playBlockedRef.current = score.appState.replayActive || score.appState.exporting || windowTooSmall || !audio.audioSupported;
  const appStateRef = useRef(score.appState);
  appStateRef.current = score.appState;

  const handleMappingChange = useCallback((next: SavedMapping) => {
    setMapping(next);
    try {
      saveMappingPreferences(next);
    } catch {
      // localStorage 在隐私模式不可写时，仅保留本次会话内存设置。
    }
  }, []);

  const handleCapturingChange = useCallback((active: boolean) => {
    captureActiveRef.current = active;
  }, []);

  const handleIsPlayBlocked = useCallback((): boolean => playBlockedRef.current, []);
  const handleShouldSuppressKeyboard = useCallback((): boolean => captureActiveRef.current, []);

  const live = useLivePerformance({
    mapping,
    onMappingChange: handleMappingChange,
    alignment: ZERO_ALIGNMENT,
    sustainMode: assistSettings.sustainMode,
    audio,
    isPlayBlocked: handleIsPlayBlocked,
    shouldSuppressKeyboard: handleShouldSuppressKeyboard,
    onLiveVoice: (event) => voiceBridgeRef.current.onVoice(event),
    onPedalChange: (down) => voiceBridgeRef.current.onPedal(down),
    onNoteStruck: (pitch) => liveBridgeRef.current.onStruck(pitch),
    onKeyReleased: (pitch) => liveBridgeRef.current.onReleased(pitch),
  });

  const recorder = useRecorderFlow({
    audio,
    appState: score.appState,
    dispatch: score.dispatch,
    dbCtl,
    getScoreDisplayName: () => score.loadedScore?.displayName ?? "",
    releaseLiveNotes: () => liveBridgeRef.current.releaseAll(),
    onSavedOpenLibrary: () => openLibraryBridgeRef.current(),
  });

  const replay = useReplayController({
    audio,
    getAppState: () => appStateRef.current,
    dispatch: score.dispatch,
    dbCtl,
    releaseLive: () => liveBridgeRef.current.releaseAll(),
    closeLibrary: () => score.closeModal(),
  });

  const library = useRecordLibrary({
    appState: score.appState,
    dispatch: score.dispatch,
    audio,
    dbCtl,
    replay,
    openLibraryModal: () => score.openModal(ModalKind.Library),
    closeLibraryModal: () => score.closeModal(),
    startRecording: recorder.startRecording,
  });

  useEffect(() => {
    liveBridgeRef.current = {
      onStruck: (pitch) => {
        score.handleStruckPitch(pitch);
        if (score.externalCard?.title === "窗口失去焦点") {
          score.setExternalCard(null);
        }
      },
      onReleased: score.handleReleasedPitch,
      releaseAll: live.releaseAllLive,
    };
  }, [score.handleStruckPitch, score.handleReleasedPitch, score.externalCard, score.setExternalCard, live.releaseAllLive]);

  useEffect(() => {
    voiceBridgeRef.current = {
      onVoice: recorder.handleLiveVoice,
      onPedal: recorder.handlePedalChange,
    };
  }, [recorder.handleLiveVoice, recorder.handlePedalChange]);

  useEffect(() => {
    openLibraryBridgeRef.current = library.openLibrary;
  }, [library.openLibrary]);

  // 失焦提示条（设计 A-15）：回放中不弹提示条，避免压盖回放控制。
  useEffect(() => {
    if (live.blurNoticeAt === 0) {
      return;
    }
    if (appStateRef.current.replayActive) {
      return;
    }
    score.setExternalCard({
      title: "窗口失去焦点",
      lines: ["已释放全部按键和手动踏板", "回到窗口后继续演奏"],
      tone: "info",
    });
    const timer = window.setTimeout(() => score.setExternalCard(null), BLUR_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [live.blurNoticeAt, score.setExternalCard]);

  const [dismissedLoadError, setDismissedLoadError] = useState<string | null>(null);
  useEffect(() => {
    setDismissedLoadError(null);
  }, [audio.loadError]);

  const leftWindowStart = getEffectiveWindow(mapping, Hand.Left, 0).windowStart;
  const rightWindowStart = getEffectiveWindow(mapping, Hand.Right, 0).windowStart;
  const overlap = doWindowsOverlap(leftWindowStart, rightWindowStart);
  const leftRangeText = handWindowRangeText(leftWindowStart);
  const rightRangeText = handWindowRangeText(rightWindowStart);

  const labelsByPitch = useMemo(() => {
    const map = new Map<number, string>();
    for (let pitch = MIDI_MIN; pitch <= MIDI_MAX; pitch += 1) {
      const leftCode = resolvePitchToCode(mapping, Hand.Left, pitch, 0);
      const rightCode = resolvePitchToCode(mapping, Hand.Right, pitch, 0);
      const code = leftCode ?? rightCode;
      if (code !== null) {
        map.set(pitch, codeToShortLabel(code));
      }
    }
    return map;
  }, [mapping]);

  const replayActiveView = replay.screenView;
  const statesByPitch = useMemo(() => {
    const map = new Map<number, KeyVisualState>();
    if (replayActiveView !== null) {
      for (const pitch of replay.pressedPitches) {
        map.set(pitch, "down");
      }
      return map;
    }
    const currentGroup = score.groups[score.session.targetIndex];
    const showTarget = score.loadedScore !== null
      && score.session.status !== ScoreTransportStatus.Stopped
      && currentGroup !== undefined;
    if (showTarget && currentGroup !== undefined) {
      for (const note of currentGroup.notes) {
        map.set(note.pitch, "target");
      }
    }
    for (const pitch of live.livePitches) {
      const isTarget = currentGroup !== undefined && currentGroup.notes.some((n) => n.pitch === pitch);
      if (score.session.status === ScoreTransportStatus.Playing && score.session.mode === FollowMode.Wait && isTarget) {
        map.set(pitch, "correct");
      } else {
        map.set(pitch, "down");
      }
    }
    const nowPerf = performance.now();
    for (const [pitch, expiry] of score.wrongPitches) {
      if (expiry > nowPerf) {
        map.set(pitch, "wrong");
      }
    }
    return map;
  }, [replayActiveView, replay.pressedPitches, score.groups, score.session, score.loadedScore, live.livePitches, score.wrongPitches]);

  const hintCard: ScreenHintCard | null = useMemo(() => {
    if (replayActiveView !== null) {
      if (replayActiveView.statusLabel === "回放中") {
        return {
          title: "回放中",
          lines: [
            `录音：${replayActiveView.name}`,
            "键盘和鼠标演奏已停用，曲谱与演奏控件已锁定",
            "停止回放后恢复",
          ],
          tone: "info",
        };
      }
      return {
        title: "已暂停",
        lines: [
          `录音：${replayActiveView.name}`,
          `停在 ${formatTimeSeconds(replay.positionSeconds)}，点「续播」继续`,
          "键盘和鼠标演奏已停用，停止回放后恢复",
        ],
        tone: "info",
      };
    }
    if (overlap && score.externalCard === null && score.wrongPitches.size === 0) {
      return OVERLAP_HINT_CARD;
    }
    return score.summary.hintCard;
  }, [replayActiveView, replay.positionSeconds, overlap, score.externalCard, score.wrongPitches, score.summary.hintCard]);

  const statusItems = useMemo<readonly AssistStatusItem[]>(() => {
    if (replayActiveView !== null) {
      const pedal = replay.pedalDown;
      return [
        { key: "manualPedal", label: `录音 手动踏板 ${pedal ? "已踩下" : "未踩下"}`, hint: "来自录音事件", on: pedal },
        { key: "transpose", label: "录音 自动升降调 关闭", hint: "回放不重算", on: false },
        { key: "sustainMode", label: "录音 延音模式 关闭", hint: "来自录音事件", on: false },
        { key: "autoBlack", label: "录音 自动黑键 关闭", hint: "回放不重算", on: false },
        { key: "autoReplace", label: "录音 超范围自动代弹", hint: "回放不重算", on: false },
        { key: "sustainHold", label: pedal ? "录音 延音保持中" : "录音 延音未保持", on: pedal },
      ];
    }
    const sustainLabel = assistSettings.sustainMode === SustainMode.Sustained
      ? "持续延音"
      : assistSettings.sustainMode === SustainMode.Score
        ? "曲谱延音"
        : "关闭";
    return [
      { key: "manualPedal", label: `手动踏板 ${live.manualPedal ? "已踩下" : "未踩下"}`, hint: "空格", on: live.manualPedal },
      { key: "transpose", label: `自动升降调 ${assistSettings.transpose ? "开启" : "关闭"}`, hint: "对齐音高", on: assistSettings.transpose },
      { key: "sustainMode", label: `延音模式 ${sustainLabel}`, hint: "按音符时间", on: assistSettings.sustainMode !== SustainMode.Off },
      { key: "autoBlack", label: `自动黑键 ${assistSettings.autoBlack ? "开启" : "关闭"}`, hint: "系统代弹", on: assistSettings.autoBlack },
      { key: "autoReplace", label: "超范围自动代弹", hint: assistSettings.autoReplace ? "开启" : "关闭", on: assistSettings.autoReplace },
      { key: "sustainHold", label: live.effectivePedal ? "延音保持中" : "延音未保持", on: live.effectivePedal },
    ];
  }, [replayActiveView, replay.pedalDown, assistSettings, live.manualPedal, live.effectivePedal]);

  if (!audio.audioSupported) {
    return <AudioBlockedScreen onRedetect={audio.redetectAudio} />;
  }
  if (windowTooSmall) {
    return <WindowTooSmallScreen width={windowSize.width} height={windowSize.height} />;
  }

  const { appState, session } = score;
  const barHintFull = appState.replayActive
    ? "回放中：曲谱与演奏控件已锁定，停止回放后恢复"
    : appState.recordingActive
      ? "正在现场录制：再次点击录制按钮结束并命名保存"
      : library.exporting
        ? "正在导出音频文件，可稍候或取消导出"
        : score.wrongPitches.size > 0
          ? "按错了：曲谱不前进，请按目标音"
          : score.loadedScore === null
            ? "还没有曲谱：点「更换曲谱」导入文件或选内置示例"
            : session.mode === FollowMode.Wait
              ? "等待模式：按对全部目标音，曲谱才前进"
              : session.status === ScoreTransportStatus.Playing
                ? "自由跟弹：按提示演奏，曲谱不会等待"
                : session.status === ScoreTransportStatus.Paused
                  ? "已暂停：曲谱停在当前进度，点「继续」接着演奏"
                  : "已加载曲谱：点「开始」开始跟弹，或直接弹奏键盘";
  const barHintShort = appState.replayActive
    ? "回放中 · 控件锁定"
    : appState.recordingActive
      ? "录制中"
      : library.exporting
        ? "导出中"
        : score.wrongPitches.size > 0
          ? "按错不前进"
          : score.loadedScore === null
            ? "未加载曲谱"
            : session.mode === FollowMode.Wait
              ? "等待目标音"
              : session.status === ScoreTransportStatus.Playing
                ? "自由跟弹中"
                : "曲谱未在播放";

  const showAudioToast = (audio.loadError !== null && dismissedLoadError !== audio.loadError) || audio.resumeError !== null;
  const audioToastText = audio.loadError ?? audio.resumeError;

  return (
    <div
      className="piano-stage"
      data-phase={appState.phase}
      data-score-loaded={String(appState.scoreLoaded)}
      data-follow-mode={appState.followMode}
      data-session-status={session.status}
      data-session-position={session.position.toFixed(3)}
      data-target-index={String(session.targetIndex)}
      data-target-count={String(session.targetCount)}
      data-split-midi={String(score.effectiveSplitMidi)}
      data-modal={score.modal}
      data-samples-ready={String(audio.samplesReady)}
      data-context-state={audio.contextState}
      data-left-window={leftRangeText}
      data-right-window={rightRangeText}
      data-total-notes={String(score.timedNotes.length)}
      data-live-voice-count={String(live.livePitches.size)}
      data-recording-active={String(appState.recordingActive)}
      data-pending-recording={String(appState.hasPendingRecording)}
      data-replay-active={String(appState.replayActive)}
      data-replay-position={replay.positionSeconds.toFixed(3)}
      data-exporting={String(library.exporting)}
      data-record-count={String(dbCtl.usage.recordCount)}
      data-used-bytes={String(dbCtl.usage.totalBytes)}
    >
      <ScoreScreen
        layout={layout}
        infoLine={score.summary.infoLine}
        targetLine={score.summary.targetLine}
        modeLine={score.summary.modeLine}
        hintCard={hintCard}
        frameRef={score.frameRef}
        splitLabel={score.loadedScore !== null ? `分割点 ${midiToNoteName(score.loadedScore.splitMidi)}` : undefined}
        onOpenSplit={score.openSplitFromMain}
        splitDisabled={appState.recordingActive || appState.replayActive}
        statusNote={audio.loadError !== null
          ? null
          : !audio.samplesReady
            ? `正在加载自托管钢琴采样 ${audio.loadProgress?.loaded ?? 0}/${audio.loadProgress?.total ?? 60}…`
            : audio.contextState !== "running"
              ? "点击琴键或按电脑键即可开启声音"
              : null}
        playback={replay.screenView}
      />

      <ControlBars
        layout={layout}
        appState={appState}
        scoreTitle={score.loadedScore?.displayName ?? null}
        scoreSubtitle={score.loadedScore?.sourceMeta ?? "键盘仍可自由演奏"}
        sessionStatus={session.status}
        followMode={appState.followMode}
        progressRatio={score.summary.progressRatio}
        currentSeconds={score.summary.currentSeconds}
        totalSeconds={score.summary.totalSeconds}
        leftRangeText={leftRangeText}
        rightRangeText={rightRangeText}
        overlap={overlap}
        hintFull={barHintFull}
        hintShort={barHintShort}
        assist={assistSettings}
        recordingActive={appState.recordingActive}
        recordingSeconds={recorder.recordingSeconds}
        onToggleRecording={recorder.toggleRecording}
        onOpenLibrary={library.openLibrary}
        onOpenModal={score.openModal}
        onRequestRemoveScore={score.requestRemoveScore}
        onStartOrResume={score.startOrResumeScore}
        onPause={score.pauseScore}
        onRestart={score.restartScore}
        onSetFollowMode={score.setFollowMode}
      />

      <PianoKeyboard
        layout={layout}
        labelsByPitch={labelsByPitch}
        statesByPitch={statesByPitch}
        leftWindowStart={leftWindowStart}
        rightWindowStart={rightWindowStart}
        leftAuto={false}
        rightAuto={false}
        overlap={overlap}
        leftRangeText={leftRangeText}
        rightRangeText={rightRangeText}
        keybedRef={live.keybedRef}
      />

      <AssistStatusBar x={layout.side} y={layout.statusY} width={layout.keysW} items={statusItems} />

      {showAudioToast && audioToastText !== null && (
        <div className="audio-error-toast" role="alert">
          <div className="audio-error-text">{audioToastText}</div>
          <div className="audio-error-actions">
            {audio.loadError !== null && (
              <MiniButton label="重试加载采样" width={96} height={26} onClick={audio.retryLoadSamples} />
            )}
            <MiniButton
              label="知道了"
              width={68}
              height={26}
              onClick={() => setDismissedLoadError(audio.loadError)}
            />
          </div>
        </div>
      )}

      {score.modal === ModalKind.Import && (
        <ImportScorePanel
          onCancel={score.closeModal}
          onImportSource={score.importSource}
          onPickBuiltin={score.importSource}
        />
      )}

      {score.modal === ModalKind.TrackSelect && score.pendingScore !== null && (
        <TrackSelectPanel
          scoreName={score.pendingScore.displayName || score.pendingScore.fileName}
          draft={score.trackDraft}
          splitMidi={score.importSplitMidi}
          onToggleTrack={score.toggleTrack}
          onAssignTrack={score.assignTrack}
          onOpenSplit={score.openSplitFromTrackPanel}
          onCancel={score.closeModal}
          onConfirm={score.confirmTrackSelect}
        />
      )}

      {score.modal === ModalKind.SplitPoint && (
        <SplitPointPanel
          initialSplitMidi={score.splitOrigin === "main" && score.loadedScore !== null
            ? score.loadedScore.splitMidi
            : score.importSplitMidi}
          onCancel={score.cancelSplitPoint}
          onConfirm={score.confirmSplitPoint}
        />
      )}

      {score.modal === ModalKind.RemoveScore && appState.scoreLoaded && (
        <RemoveScorePanel
          scoreName={score.loadedScore?.displayName ?? "未命名曲谱"}
          onCancel={score.cancelRemoveScore}
          onConfirm={score.confirmRemoveScore}
        />
      )}

      {score.modal === ModalKind.ParseError && score.parseFailure !== null && (
        <ParseErrorPanel
          fileName={score.parseFailure.fileName}
          error={score.parseFailure.error}
          onRetryFile={() => score.openModal(ModalKind.Import)}
          onUseBuiltin={score.importSource}
          onClose={score.closeModal}
        />
      )}

      {score.modal === ModalKind.Assist && (
        <AssistPanel
          settings={assistSettings}
          onChange={setAssistSettings}
          onClose={score.closeModal}
          disabled={appState.replayActive}
        />
      )}

      {score.modal === ModalKind.Mapping && (
        <MappingPanel
          mapping={mapping}
          onChange={handleMappingChange}
          onClose={score.closeModal}
          onCapturingChange={handleCapturingChange}
          disabled={appState.replayActive}
        />
      )}

      <StageCOverlays
        appState={appState}
        modal={score.modal}
        dbCtl={dbCtl}
        recorder={recorder}
        replay={replay}
        library={library}
        onOpenLibraryModal={() => score.openModal(ModalKind.Library)}
      />
    </div>
  );
}
