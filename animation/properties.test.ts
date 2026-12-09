import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { createRAFProperties, effect_RAFProperties } from "./properties"

// ---------- ---------- ---------- ---------- ----------
// 偽 DOM と requestAnimationFrame のモック

const createFakeDom = () => ({
	style: {
		setProperty: vi.fn(),
		willChange : ""
	}
})

let domsBySelector: Record<string, ReturnType<typeof createFakeDom>[]> = {}
let rafQueue: (() => void)[] = []

const flushFrame = () => {
	const queue = rafQueue
	rafQueue = []
	queue.forEach(cb => cb())
}

beforeEach(() => {
	domsBySelector = {}
	rafQueue = []
	vi.stubGlobal("document", {
		querySelectorAll: (selector: string) => domsBySelector[selector] ?? []
	})
	vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
		rafQueue.push(cb)
		return rafQueue.length
	})
})

afterEach(() => {
	vi.unstubAllGlobals()
})

// ---------- ---------- ---------- ---------- ----------
describe("createRAFProperties", () => {

	it("RAFTask が作られ、properties が extension に入る", () => {
		const properties = [{ ".box": { opacity: (p: number) => `${p}` } }]
		const task = createRAFProperties({ id: "t1", duration: 100, properties })

		expect(task.id).toBe("t1")
		expect(task.duration).toBe(100)
		expect(task.extension.properties).toBe(properties)
	})

	it("action で progress を渡して style が設定される", () => {
		const dom = createFakeDom()
		domsBySelector[".box"] = [dom]

		const task = createRAFProperties({
			id: "t1", duration: 100,
			properties: [{ ".box": { opacity: (p: number) => `${p}` } }]
		})

		task.action({}, task)
		// 開始前なので progress は 0
		expect(dom.style.setProperty).toHaveBeenCalledWith("opacity", "0")
	})

	it("1つのオブジェクトに複数セレクタがあっても全部処理される", () => {
		const domA = createFakeDom()
		const domB = createFakeDom()
		domsBySelector[".a"] = [domA]
		domsBySelector[".b"] = [domB]

		const task = createRAFProperties({
			id: "t1", duration: 100,
			properties: [{
				".a": { opacity: () => "1" },
				".b": { opacity: () => "0" }
			}]
		})

		task.action({}, task)
		expect(domA.style.setProperty).toHaveBeenCalledWith("opacity", "1")
		expect(domB.style.setProperty).toHaveBeenCalledWith("opacity", "0")
	})

	it("finish で willChange が解除され、props.finish が2フレーム後に呼ばれる", () => {
		const dom = createFakeDom()
		dom.style.willChange = "transform"
		domsBySelector[".box"] = [dom]

		const finish = vi.fn((state: any) => state)
		const task = createRAFProperties({
			id: "t1", duration: 100, finish,
			properties: [{ ".box": { transform: () => "none" } }]
		})

		const [state, effect] = task.finish!({}, task) as [any, any]
		expect(dom.style.willChange).toBe("")

		let dispatched: any
		effect((fn: any) => { dispatched = fn })

		flushFrame()
		expect(dispatched).toBeUndefined()  // まだ1フレーム目

		flushFrame()
		expect(dispatched).toBeDefined()
		dispatched(state)
		expect(finish).toHaveBeenCalledTimes(1)
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("effect_RAFProperties", () => {

	it("transform / opacity には willChange が設定される", () => {
		const dom = createFakeDom()
		domsBySelector[".box"] = [dom]

		effect_RAFProperties({
			id: "t1", duration: 100, keyNames: ["tasks"],
			properties: [{
				".box": {
					transform: () => "none",
					opacity  : () => "1",
					color    : () => "red"
				}
			}]
		})

		expect(dom.style.willChange).toBe("transform,opacity")
	})

	it("GPU 対象でないプロパティだけなら willChange は空", () => {
		const dom = createFakeDom()
		domsBySelector[".box"] = [dom]

		effect_RAFProperties({
			id: "t1", duration: 100, keyNames: ["tasks"],
			properties: [{ ".box": { color: () => "red" } }]
		})

		expect(dom.style.willChange).toBe("")
	})

	it("1フレーム後にタスクが state に追加される", () => {
		domsBySelector[".box"] = [createFakeDom()]

		let state: any = { tasks: [] }
		const dispatch = (fn: any) => { state = fn(state) }

		const effect = effect_RAFProperties({
			id: "t1", duration: 100, keyNames: ["tasks"],
			properties: [{ ".box": { opacity: () => "1" } }]
		})
		effect(dispatch)

		expect(state.tasks).toHaveLength(0)  // まだフレーム前
		flushFrame()
		expect(state.tasks).toHaveLength(1)
		expect(state.tasks[0].id).toBe("t1")
	})

	it("同じ id のタスクは置き換えられる", () => {
		domsBySelector[".box"] = [createFakeDom()]

		let state: any = { tasks: [] }
		const dispatch = (fn: any) => { state = fn(state) }

		const props = {
			id: "t1", duration: 100, keyNames: ["tasks"],
			properties: [{ ".box": { opacity: () => "1" } }]
		}
		effect_RAFProperties(props)(dispatch)
		flushFrame()
		const first = state.tasks[0]

		effect_RAFProperties(props)(dispatch)
		flushFrame()
		expect(state.tasks).toHaveLength(1)
		expect(state.tasks[0]).not.toBe(first)
	})
})
