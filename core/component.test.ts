import { describe, it, expect, vi, afterEach } from "vitest"
import { el, concatAction, getClassList, deleteKeys } from "./component"

// ---------- ---------- ---------- ---------- ----------
describe("el", () => {

	it("タグと props が入る", () => {
		const div = el("div")
		const vnode = div({ id: "root" })
		expect(vnode.tag).toBe("div")
		expect((vnode.props as any).id).toBe("root")
	})

	it("props 省略でも動く", () => {
		const div = el("div")
		expect(div().props).toEqual({})
	})

	it("文字列の子はテキストノードになる", () => {
		const div = el("div")
		const vnode = div({}, "hello")
		expect(vnode.children).toHaveLength(1)
		expect((vnode.children[0] as any) .tag).toBe("hello")
	})

	it("数値や false も文字列化される", () => {
		const div = el("div")
		const vnode = div({}, 42, false)
		expect((vnode.children[0] as any).tag).toBe("42")
		expect((vnode.children[1] as any).tag).toBe("false")
	})

	it("null と undefined の子は除かれる", () => {
		const div = el("div")
		const vnode = div({}, "a", null, undefined, "b")
		expect(vnode.children).toHaveLength(2)
	})

	it("配列の子は平坦化される", () => {
		const div = el("div")
		const span = el("span")
		const vnode = div({}, [span({}, "a"), [span({}, "b")]])
		expect(vnode.children).toHaveLength(2)
		expect((vnode.children[0] as any).tag).toBe("span")
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("concatAction", () => {

	afterEach(() => {
		vi.unstubAllGlobals()
	})

	it("action が undefined なら newState をそのまま返す", () => {
		const state = { count: 1 }
		expect(concatAction(undefined, state, null)).toBe(state)
	})

	it("action があれば [newState, effect] を返す", () => {
		const state = { count: 1 }
		const result = concatAction((s: any) => s, state, null)
		expect(Array.isArray(result)).toBe(true)
		expect(result[0]).toBe(state)
		expect(typeof result[1]).toBe("function")
	})

	it("effect は1フレーム後に action を dispatch する", () => {
		// requestAnimationFrame を手動実行できる形に差し替える
		let rafCallback: (() => void) | undefined
		vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
			rafCallback = cb
			return 1
		})

		const action = vi.fn((state: any, e: any) => ({ count: state.count + e }))
		const [, effect] = concatAction(action, { count: 1 }, 10) as [any, any]

		// dispatch の代わりに、渡された関数を受け取る
		let dispatched: any
		effect((fn: any) => { dispatched = fn })

		// まだフレームが来てないので dispatch されていない
		expect(dispatched).toBeUndefined()

		// フレームを実行
		rafCallback!()
		expect(dispatched({ count: 1 })).toEqual({ count: 11 })
		expect(action).toHaveBeenCalledWith({ count: 1 }, 10)
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("getClassList", () => {

	it("クラス文字列を分割する", () => {
		expect(getClassList({ class: "a b c" })).toEqual(["a", "b", "c"])
	})

	it("余分な空白は除かれる", () => {
		expect(getClassList({ class: "  a   b  " })).toEqual(["a", "b"])
	})

	it("class がなければ空配列", () => {
		expect(getClassList({})).toEqual([])
		expect(getClassList({ class: "" })).toEqual([])
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("deleteKeys", () => {

	it("指定したキーが除かれる", () => {
		const props = { id: "root", class: "a", title: "t" }
		expect(deleteKeys(props, "class", "title")).toEqual({ id: "root" })
	})

	it("元の props は変更されない", () => {
		const props = { id: "root", class: "a" }
		deleteKeys(props, "class")
		expect(props).toEqual({ id: "root", class: "a" })
	})

	it("存在しないキーを指定しても問題ない", () => {
		const props = { id: "root" }
		expect(deleteKeys(props, "class" as any)).toEqual({ id: "root" })
	})
})
