import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { effect_toast } from "./effects"

// dispatch の代わり：action を state に適用するだけ
const createStore = (initial: any) => {
	let state = initial
	return {
		dispatch: (fn: any) => { state = fn(state) },
		get state() { return state }
	}
}

// Effect は合併型で直接呼べないので、ここで吸収する
const run = (effect: any, dispatch: any) => effect(dispatch)

describe("effect_toast", () => {

	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it("値を設定し、duration 後に元の値に戻る", () => {
		const store = createStore({ msg: "orig" })
		run(effect_toast({ keyNames: ["msg"], value: "toast", duration: 1000 }), store.dispatch)

		expect(store.state.msg).toBe("toast")

		vi.advanceTimersByTime(999)
		expect(store.state.msg).toBe("toast")

		vi.advanceTimersByTime(1)
		expect(store.state.msg).toBe("orig")
	})

	it("duration 省略時は 2000ms", () => {
		const store = createStore({ msg2: "orig" })
		run(effect_toast({ keyNames: ["msg2"], value: "toast" }), store.dispatch)

		vi.advanceTimersByTime(1999)
		expect(store.state.msg2).toBe("toast")

		vi.advanceTimersByTime(1)
		expect(store.state.msg2).toBe("orig")
	})

	it("連打されたら戻し先は最初の値、タイマーは最後から数える", () => {
		const store = createStore({ msg3: "orig" })

		run(effect_toast({ keyNames: ["msg3"], value: "first", duration: 1000 }), store.dispatch)
		vi.advanceTimersByTime(800)

		// 800ms 時点で2回目
		run(effect_toast({ keyNames: ["msg3"], value: "second", duration: 1000 }), store.dispatch)
		expect(store.state.msg3).toBe("second")

		// 最初の期限（1000ms）を過ぎても戻らない
		vi.advanceTimersByTime(200)
		expect(store.state.msg3).toBe("second")

		// 2回目から 1000ms で、最初の値に戻る（"first" ではない）
		vi.advanceTimersByTime(800)
		expect(store.state.msg3).toBe("orig")
	})

	it("keyNames が違えば干渉しない", () => {
		const store = createStore({ a: "origA", b: "origB" })

		run(effect_toast({ keyNames: ["a"], value: "toastA", duration: 1000 }), store.dispatch)
		run(effect_toast({ keyNames: ["b"], value: "toastB", duration: 2000 }), store.dispatch)

		vi.advanceTimersByTime(1000)
		expect(store.state.a).toBe("origA")
		expect(store.state.b).toBe("toastB")

		vi.advanceTimersByTime(1000)
		expect(store.state.b).toBe("origB")
	})

	it("途中で値が書き換えられたら、戻しで上書きしない", () => {
		const store = createStore({ msg4: "orig" })
		run(effect_toast({ keyNames: ["msg4"], value: "toast", duration: 1000 }), store.dispatch)

		// 外部から書き換え
		store.dispatch((state: any) => ({ ...state, msg4: "changed" }))

		vi.advanceTimersByTime(1000)
		expect(store.state.msg4).toBe("changed")
	})

	it("ネストした keyNames でも動く", () => {
		const store = createStore({ ui: { msg: "orig" } })
		run(effect_toast({ keyNames: ["ui", "msg"], value: "toast", duration: 1000 }), store.dispatch)

		expect(store.state.ui.msg).toBe("toast")
		vi.advanceTimersByTime(1000)
		expect(store.state.ui.msg).toBe("orig")
	})
})
