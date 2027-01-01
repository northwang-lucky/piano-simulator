import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./styles/studio.css";
import {
  Hand, getEffectiveWindow, midiToNoteName,
} from "../core/index.ts";
import type { RuntimeAlignment, SavedMapping } from "../core/index.ts";
import { AppPhase, FollowMode, ScoreTransportStatus, getCurrentTargetGroup, isWaitDrivenMode } from "../app/index.ts";
import {
  loadAssistPreferences, loadMappingPreferences, saveAssistPreferences, saveMappingPreferences,
} from "../storage/index.ts";
import type { AssistConfig, ScoreInputOptions } from "../app/index.ts";
import { useWindowSize } from "./hooks/use-window-size.ts";
import { usePianoAudio } from "./hooks/use-piano-audio.ts";
import { useLivePerformance } from "./hooks/use-live-performance.ts";
import type { LiveVoiceEvent } from "./hooks/use-live-performance.ts";
import { useScoreController } from "./hooks/use-score-controller.ts";
import { useRecordingDb } from "./hooks/use-recording-db.ts";
import { useRecorderFlow } from "./hooks/use-recorder-flow.ts";
import { useReplayController } from "./hooks/use-replay-controller.ts";
import { useRecordLibrary } from "./hooks/use-record-library.ts";
import { useAssistRuntime } from "./hooks/use-assist-runtime.ts";
import { MIN_WINDOW_HEIGHT, MIN_WINDOW_WIDTH, computeWindowLayout, formatTimeSeconds } from "./model/layout.ts";
import { doWindowsOverlap, handWindowRangeText } from "./model/labels.ts";
import {
  buildBarHints, buildHintCard, buildKeyStates, buildPitchLabels, buildStatusItems, buildTargetLine,
} from "./model/main-stage-view.ts";
import { ModalKind } from "./model/types.ts";
import type { AssistSettingsState } from "./model/types.ts";
import { ControlBars } from "./components/ControlBars.tsx";
import { PianoKeyboard } from "./components/PianoKeyboard.tsx";
import { ScoreScreen } from "./components/ScoreScreen.tsx";
import { AssistStatusBar } from "./components/AssistStatusBar.tsx";
import { MasterVolumeControl } from "./components/MasterVolumeControl.tsx";
import { StageCOverlays } from "./components/StageCOverlays.tsx";
import { ImportScorePanel } from "./panels/ImportScorePanel.tsx";
import { TrackSelectPanel } from "./panels/TrackSelectPanel.tsx";
import { SplitPointPanel } from "./panels/SplitPointPanel.tsx";
import { RemoveScorePanel } from "./panels/RemoveScorePanel.tsx";
import { ParseErrorPanel } from "./panels/ParseErrorPanel.tsx";
import { AssistPanel } from "./panels/AssistPanel.tsx";
import { RangePracticePanel } from "./panels/RangePracticePanel.tsx";
import { MappingPanel } from "./panels/MappingPanel.tsx";
import { WindowTooSmallScreen } from "./screens/WindowTooSmallScreen.tsx";
import { AudioBlockedScreen } from "./screens/AudioBlockedScreen.tsx";
import { MiniButton } from "./components/PanelControls.tsx";

const BLUR_NOTICE_MS = 3200;

/** 钢琴模拟器前端主入口：组装 core/app/audio/storage/export 接口与当前 r22 界面。 */
export interface PianoAppProps {
  /** 桌面壳顶部预留高度（像素）：浏览器为 0，Electron 木纹标题条为 32。 */
  readonly topInset?: number;
}

export function PianoApp({ topInset = 0 }: PianoAppProps = {}) {
  const windowSize = useWindowSize(topInset);
  const layout = computeWindowLayout(windowSize.width, windowSize.height);
  const audio = usePianoAudio();

  const [mapping, setMapping] = useState<SavedMapping>(() => loadMappingPreferences());
  // 惰性读取一次本地持久化辅助开关；后续修改通过 effect 自动写回 localStorage。
  const [assistSettings, setAssistSettings] = useState<AssistSettingsState>(() => loadAssistPreferences());

  const liveBridgeRef = useRef({
    onStruck: (_pitch: number) => undefined as void,
    onReleased: (_pitch: number) => undefined as void,
    releaseAll: () => undefined as void,
  });
  const voiceBridgeRef = useRef({
    onVoice: (_event: LiveVoiceEvent) => undefined as void,
  });
  const scoreBridgeRef = useRef<{
    getInputOptions: () => ScoreInputOptions;
    isAutoNoteTarget: (noteId: number) => boolean;
  }>({
    getInputOptions: () => ({}),
    isAutoNoteTarget: () => false,
  });
  const liveAssistBridgeRef = useRef({
    resolvePressPitch: (_code: string, defaultPitch: number): number => defaultPitch,
    shouldSuppressPitch: (_pitch: number): boolean => false,
  });
  const sharedAlignment = useRef<{ left: number; right: number }>({ left: 0, right: 0 });
  const openLibraryBridgeRef = useRef((): void => undefined);
  const playBlockedRef = useRef(false);
  const captureActiveRef = useRef(false);

  const score = useScoreController({
    audioCurrentTime: () => audio.contextRef.current?.currentTime ?? performance.now() / 1000,
    screenHeight: layout.screenH,
    onClearLiveForSessionChange: () => liveBridgeRef.current.releaseAll(),
    getInputOptions: () => scoreBridgeRef.current.getInputOptions(),
    isAutoNoteTarget: (noteId) => scoreBridgeRef.current.isAutoNoteTarget(noteId),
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

  useEffect(() => {
    saveAssistPreferences(assistSettings);
  }, [assistSettings]);

  const handleCapturingChange = useCallback((active: boolean) => {
    captureActiveRef.current = active;
  }, []);

  const handleIsPlayBlocked = useCallback((): boolean => playBlockedRef.current, []);
  const handleShouldSuppressKeyboard = useCallback((): boolean => captureActiveRef.current, []);

  const live = useLivePerformance({
    mapping,
    onMappingChange: handleMappingChange,
    alignment: sharedAlignment.current,
    audio,
    isPlayBlocked: handleIsPlayBlocked,
    shouldSuppressKeyboard: handleShouldSuppressKeyboard,
    shouldSuppressPitch: (pitch) => liveAssistBridgeRef.current.shouldSuppressPitch(pitch),
    resolvePressPitch: (code, defaultPitch) => liveAssistBridgeRef.current.resolvePressPitch(code, defaultPitch),
    onLiveVoice: (event) => voiceBridgeRef.current.onVoice(event),
    onNoteStruck: (pitch) => liveBridgeRef.current.onStruck(pitch),
    onKeyReleased: (pitch) => liveBridgeRef.current.onReleased(pitch),
    autoKeyVelocity: assistSettings.autoKeyVelocity,
    getManualVelocityContext: () => {
      const nowSession = score.getSessionNow();
      return {
        currentGroup: getCurrentTargetGroup(nowSession, score.activeGroups),
        timedNotes: score.timedNotes,
        position: nowSession.position,
      };
    },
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

  const assistConfig = useMemo<AssistConfig>(() => ({
    autoTranspose: assistSettings.transpose,
    sustainMode: assistSettings.sustainMode,
    autoBlackKey: assistSettings.autoBlack,
    autoOutOfScope: assistSettings.autoReplace,
    autoKeyVelocity: assistSettings.autoKeyVelocity,
  }), [assistSettings]);

  const assist = useAssistRuntime({
    config: assistConfig,
    mapping,
    score,
    audio,
    manualPedal: live.manualPedal,
    getActiveRecorder: recorder.getActiveRecorder,
    getRecordingStartClock: recorder.getRecordingStartClock,
    clockNow: () => audio.contextRef.current?.currentTime ?? performance.now() / 1000,
  });
  sharedAlignment.current.left = assist.alignment.left;
  sharedAlignment.current.right = assist.alignment.right;

  const replay = useReplayController({
    audio,
    getAppState: () => appStateRef.current,
    dispatch: score.dispatch,
    dbCtl,
    releaseLive: () => liveBridgeRef.current.releaseAll(),
    closeLibrary: () => score.closeModal(),
    cancelScoreCountdown: score.cancelCountdown,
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
    };
  }, [recorder.handleLiveVoice]);

  useEffect(() => {
    scoreBridgeRef.current = {
      getInputOptions: () => ({
        requiredNoteIds: assist.requiredNoteIds,
        autoCompletedNoteIds: assist.autoCompletedIds,
      }),
      isAutoNoteTarget: (noteId) => assist.autoNoteIds.has(noteId),
    };
    liveAssistBridgeRef.current = {
      resolvePressPitch: assist.resolvePressPitch,
      shouldSuppressPitch: assist.shouldSuppressPitch,
    };
  }, [assist.requiredNoteIds, assist.autoCompletedIds, assist.autoNoteIds, assist.resolvePressPitch, assist.shouldSuppressPitch]);

  useEffect(() => {
    openLibraryBridgeRef.current = library.openLibrary;
  }, [library.openLibrary]);

  // Escape 只在 ScoreCountdown 阶段以捕获阶段监听：拦截后续处理，只调用 cancelCountdown，不触发普通暂停或弹窗开关。
  useEffect(() => {
    const handleEscapeCapture = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || appStateRef.current.phase !== AppPhase.ScoreCountdown) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      score.cancelCountdown();
    };
    window.addEventListener("keydown", handleEscapeCapture, true);
    return () => window.removeEventListener("keydown", handleEscapeCapture, true);
  }, [score.cancelCountdown]);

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

  const leftWindowStart = getEffectiveWindow(mapping, Hand.Left, assist.alignment.left).windowStart;
  const rightWindowStart = getEffectiveWindow(mapping, Hand.Right, assist.alignment.right).windowStart;
  const overlap = doWindowsOverlap(leftWindowStart, rightWindowStart);
  const leftRangeText = handWindowRangeText(leftWindowStart);
  const rightRangeText = handWindowRangeText(rightWindowStart);

  const labelsByPitch = useMemo(() => buildPitchLabels({
    mapping, alignment: assist.alignment, compensatedLabels: assist.compensatedLabelByPitch,
  }), [mapping, assist.alignment, assist.compensatedLabelByPitch]);

  const replayActiveView = replay.screenView;
  const statesByPitch = useMemo(() => buildKeyStates({
    replayPressed: replayActiveView !== null ? replay.pressedPitches : null,
    userTargetPitches: assist.userTargetPitches,
    autoMarkerPitches: assist.autoMarkerPitches,
    livePitches: live.livePitches,
    sessionStatus: score.session.status,
    followMode: score.session.mode,
    wrongPitches: score.wrongPitches,
  }), [replayActiveView, replay.pressedPitches, assist.userTargetPitches, assist.autoMarkerPitches, score.session.status, score.session.mode, live.livePitches, score.wrongPitches]);

  const currentGroupNotes = score.activeGroups[score.session.targetIndex]?.notes ?? [];
  const targetLine = useMemo(() => buildTargetLine({
    replayActive: score.appState.replayActive,
    scoreLoaded: score.loadedScore !== null,
    summary: score.summary,
    mode: score.session.mode,
    groupNotes: currentGroupNotes,
    autoNotes: assist.plan.autoNotes,
    requiredNoteIds: assist.requiredNoteIds,
  }), [score.appState.replayActive, score.loadedScore, score.summary, score.session.mode, currentGroupNotes, assist.plan.autoNotes, assist.requiredNoteIds]);

  const hintCard = useMemo(() => buildHintCard({
    replayStatusLabel: replayActiveView?.statusLabel ?? null,
    replayName: replayActiveView?.name ?? null,
    replayPositionSeconds: replay.positionSeconds,
    overlap,
    externalCard: score.externalCard,
    hasWrongPitches: score.wrongPitches.size > 0,
    fallbackCard: score.summary.hintCard,
    suppressStageCard: score.session.status === ScoreTransportStatus.Playing
      && (score.session.mode === FollowMode.Auto || isWaitDrivenMode(score.session.mode)),
  }), [replayActiveView, replay.positionSeconds, overlap, score.externalCard, score.wrongPitches.size, score.summary.hintCard, score.session.status, score.session.mode]);

  const statusItems = useMemo(() => buildStatusItems({
    inReplay: replayActiveView !== null,
    replayPedalDown: replay.pedalDown,
    indicators: assist.indicators,
  }), [replayActiveView, replay.pedalDown, assist.indicators]);

  if (!audio.audioSupported) {
    return <AudioBlockedScreen onRedetect={audio.redetectAudio} />;
  }
  if (windowTooSmall) {
    return <WindowTooSmallScreen width={windowSize.width} height={windowSize.height} />;
  }

  const { appState, session } = score;
  const barHints = buildBarHints({
    appState,
    exporting: library.exporting,
    hasWrong: score.wrongPitches.size > 0,
    transposeOn: assistSettings.transpose,
    sessionMode: session.mode,
    sessionStatus: session.status,
  });

  const showAudioToast = (audio.loadError !== null && dismissedLoadError !== audio.loadError) || audio.resumeError !== null;
  const audioToastText = audio.loadError ?? audio.resumeError;

  return (
    <div
      className="piano-stage"
      style={{ top: topInset, bottom: "auto", height: layout.h }}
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
      data-align-left={String(assist.alignment.left)}
      data-align-right={String(assist.alignment.right)}
      data-auto-note-count={String(assist.autoNoteIds.size)}
      data-user-key-count={String(assist.plan.userKeys.length)}
      data-compensated-count={String(assist.compensatedPitches.size)}
      data-score-pedal={String(assist.scorePedalActive)}
      data-effective-sustain={String(assist.indicators.effectiveSustain)}
      data-countdown-digit={score.countdownDigit === null ? "" : String(score.countdownDigit)}
      data-range-round={score.rangeConfig === null ? "" : String(score.rangeConfig.round)}
    >
      <ScoreScreen
        layout={layout}
        infoLine={score.summary.infoLine}
        targetLine={targetLine}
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
        countdownDigit={score.countdownDigit}
        roundLine={score.summary.roundLine}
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
        leftAuto={assist.leftAuto}
        rightAuto={assist.rightAuto}
        overlap={overlap}
        hintFull={barHints.full}
        hintShort={barHints.short}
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
        onCancelCountdown={score.cancelCountdown}
      />

      <PianoKeyboard
        layout={layout}
        labelsByPitch={labelsByPitch}
        statesByPitch={statesByPitch}
        leftWindowStart={leftWindowStart}
        rightWindowStart={rightWindowStart}
        leftAuto={assist.leftAuto}
        rightAuto={assist.rightAuto}
        overlap={overlap}
        leftRangeText={leftRangeText}
        rightRangeText={rightRangeText}
        keybedRef={live.keybedRef}
        compensatedPitches={assist.compensatedPitches}
      />

      <AssistStatusBar
        x={layout.side}
        y={layout.statusY}
        width={layout.keysW}
        items={statusItems}
        volumeControl={(
          <MasterVolumeControl
            percent={audio.masterVolumePercent}
            onSetPercent={audio.setMasterVolumePercent}
            onToggleMute={audio.toggleMasterMute}
          />
        )}
      />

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

      {score.modal === ModalKind.RangePractice && score.loadedScore !== null && (
        <RangePracticePanel
          groups={score.groups}
          timeline={{
            tempoMap: score.loadedScore.score.tempoMap,
            timeSignatureMap: score.loadedScore.score.timeSignatureMap,
          }}
          scoreName={score.loadedScore.displayName}
          initialStartBar={score.rangeConfig?.startBar}
          initialEndBar={score.rangeConfig?.endBar}
          onCancel={score.closeModal}
          onConfirm={score.confirmRangePractice}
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
