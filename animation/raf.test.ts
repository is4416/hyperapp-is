import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { RAFTask, subscription_RAFManager } from "./raf"

// ---------- ---------- ---------- ---------- ----------
// requestAnimationFrame のモック
// フレームは flushFrame(now) で手動実行する

let rafQueue: ((now: number) => void)[] = []

const flushFrame = (now: number) => {
	const queue = rafQueue
	rafQueue = []
	queue.forEach(cb => cb(now))
}

// dispatch の代わり
const createStore = (initial: any) => {
	let state = initial
	return {
		dispatch: (fn: any) => { state = fn(state) },
		get state() { return state }
	}
}

// subscription を開始するヘルパー
const startManager = (store: any, keyNames = ["tasks"]) => {
	const [run, payload] = subscription_RAFManager(store.state, keyNames) as any
	return run(store.dispatch, payload) as () => void
}

beforeEach(() => {
	rafQueue = []
	vi.stubGlobal("requestAnimationFrame", (cb: (now: number) => void) => {
		rafQueue.push(cb)
		return rafQueue.length
	})
	vi.stubGlobal("cancelAnimationFrame", vi.fn())
})

afterEach(() => {
	vi.unstubAllGlobals()
})

// ---------- ---------- ---------- ---------- ----------
describe("RAFTask", () => {

	it("開始前の progress は 0", () => {
		const task = new RAFTask({ id: "t1", duration: 100, action: s => s })
		expect(task.progress).toBe(0)
		expect(task.isDone).toBe(false)
	})

	it("clone は時間を初期化する", () => {
		const task = new RAFTask({ id: "t1", duration: 100, delay: 50, action: s => s })
		const cloned = task.clone()
		expect(cloned.id).toBe("t1")
		expect(cloned.duration).toBe(100)
		expect(cloned.delay).toBe(50)
		expect(cloned.progress).toBe(0)
		expect(cloned).not.toBe(task)
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("subscription_RAFManager", () => {

	it("タスクがなければ何もしない", () => {
		const store = createStore({ tasks: [] })
		const finalize = startManager(store)
		expect(rafQueue).toHaveLength(0)
		finalize()
	})

	it("keyNames の参照が安定している（再起動防止）", () => {
		const store = createStore({ tasks: [] })
		const [, payload1] = subscription_RAFManager(store.state, ["tasks"]) as any
		const [, payload2] = subscription_RAFManager(store.state, ["tasks"]) as any
		expect(payload1.keyNames).toBe(payload2.keyNames)
	})

	it("ループが開始され、action が呼ばれる", () => {
		const progresses: number[] = []
		const task = new RAFTask({
			id: "t1", duration: 100,
			action: (state: any, t: any) => {
				progresses.push(t.progress)
				return state
			}
		})
		const store = createStore({ tasks: [task] })
		startManager(store)

		// ループが登録されている（開始漏れの回帰テスト）
		expect(rafQueue.length).toBeGreaterThan(0)

		flushFrame(0)    // loop のみ
		flushFrame(0)    // action(progress 0) + loop
		expect(progresses).toEqual([0])

		flushFrame(50)   // action(まだ 0) + loop(50)
		flushFrame(100)  // action(0.5) + loop(100 → 完了)
		expect(progresses).toEqual([0, 0, 0.5])
	})

	it("duration を過ぎたら finish が呼ばれ、タスクが除かれる", () => {
		const finish = vi.fn((state: any) => state)
		const task = new RAFTask({
			id: "t1", duration: 100,
			action: (state: any) => state,
			finish
		})
		const store = createStore({ tasks: [task] })
		startManager(store)

		flushFrame(0)
		flushFrame(0)
		flushFrame(100)  // loop: progress 1 → finish 予約、タスク除去
		expect(store.state.tasks).toHaveLength(0)

		flushFrame(100)  // finish 実行
		expect(finish).toHaveBeenCalledTimes(1)
	})

	it("delay 中は progress が 0 のまま", () => {
		const progresses: number[] = []
		const task = new RAFTask({
			id: "t1", duration: 100, delay: 100,
			action: (state: any, t: any) => {
				progresses.push(t.progress)
				return state
			}
		})
		const store = createStore({ tasks: [task] })
		startManager(store)

		flushFrame(0)    // loop: startTime = 100
		flushFrame(50)   // delay 中
		flushFrame(150)  // delay 終了 + 50 経過した loop
		expect(progresses).toEqual([0, 0])

		flushFrame(200)  // action が 0.5 を見る
		expect(progresses).toEqual([0, 0, 0.5])
	})

	it("pause 中は action が呼ばれず、resume で続きから進む", () => {
		const progresses: number[] = []
		const task = new RAFTask({
			id: "t1", duration: 100,
			action: (state: any, t: any) => {
				progresses.push(t.progress)
				return state
			}
		})
		const store = createStore({ tasks: [task] })
		startManager(store)

		flushFrame(0)
		flushFrame(0)
		expect(progresses).toEqual([0])

		task.paused = true
		flushFrame(50)   // pause 前に予約済みの action は実行される
		flushFrame(100)  // pause 中は新しい action が予約されない
		expect(progresses).toEqual([0, 0])
		expect(store.state.tasks).toHaveLength(1)

		task.paused = false
		flushFrame(150)  // resume: pause していた分だけ開始時刻がずれる
		flushFrame(200)  // action が 0.5 を見る
		expect(progresses).toEqual([0, 0, 0.5])
	})

	it("finalize で cancelAnimationFrame が呼ばれる", () => {
		const task = new RAFTask({ id: "t1", duration: 100, action: s => s })
		const store = createStore({ tasks: [task] })
		const finalize = startManager(store)

		finalize()
		expect(cancelAnimationFrame).toHaveBeenCalled()
	})
})
