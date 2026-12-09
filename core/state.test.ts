import { describe, it, expect } from "vitest"
import {
	getValue, setValue,
	getLocalState, setLocalState, createLocalKey
} from "./state"

// ---------- ---------- ---------- ---------- ----------
describe("getValue", () => {

	it("ネストした値を取り出せる", () => {
		const state = { user: { name: "ishimaru" } }
		expect(getValue(state, ["user", "name"], "")).toBe("ishimaru")
	})

	it("存在しないキーは def を返す", () => {
		const state = { user: { name: "ishimaru" } }
		expect(getValue(state, ["user", "age"], 0)).toBe(0)
	})

	it("途中が null なら def を返す", () => {
		const state = { user: null }
		expect(getValue(state, ["user", "name"], "none")).toBe("none")
	})

	it("途中がオブジェクトでなければ def を返す", () => {
		const state = { user: "ishimaru" }
		expect(getValue(state, ["user", "name"], "none")).toBe("none")
	})

	it("値が 0 や false でも def に化けない", () => {
		const state = { count: 0, flag: false }
		expect(getValue(state, ["count"], 99)).toBe(0)
		expect(getValue(state, ["flag"], true)).toBe(false)
	})

	it("keyNames が空なら state 自体を返す", () => {
		const state = { user: { name: "ishimaru" } }
		expect(getValue(state, [], null)).toBe(state)
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("setValue", () => {

	it("ネストした値を書き換える", () => {
		const state = { user: { name: "ishimaru" } }
		const next = setValue(state, ["user", "name"], "sam")
		expect(next.user.name).toBe("sam")
	})

	it("元の state は変更されない", () => {
		const state = { user: { name: "ishimaru" } }
		setValue(state, ["user", "name"], "sam")
		expect(state.user.name).toBe("ishimaru")
	})

	it("存在しない途中キーはオブジェクトとして作られる", () => {
		const state = {}
		const next = setValue(state, ["a", "b", "c"], 1)
		expect(next).toEqual({ a: { b: { c: 1 } } })
	})

	it("途中がオブジェクトでなければ上書きされる", () => {
		const state = { user: "ishimaru" }
		const next = setValue(state, ["user", "name"], "sam")
		expect(next).toEqual({ user: { name: "sam" } })
	})

	it("関係ない枝はそのまま残る", () => {
		const state = { user: { name: "ishimaru" }, count: 1 }
		const next = setValue(state, ["user", "name"], "sam")
		expect(next.count).toBe(1)
	})

	it("配列は末端の値としてそのまま入る", () => {
		const state = { tasks: [] as string[] }
		const next = setValue(state, ["tasks"], ["a", "b"])
		expect(next.tasks).toEqual(["a", "b"])
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("createLocalKey", () => {

	it("local_key_ プレフィックスが付く", () => {
		expect(createLocalKey("dialog1")).toBe("local_key_dialog1")
	})
})

// ---------- ---------- ---------- ---------- ----------
describe("getLocalState / setLocalState", () => {

	it("未設定なら def が返る", () => {
		const state = {}
		expect(getLocalState(state, "id1", { open: false })).toEqual({ open: false })
	})

	it("set した値を get できる", () => {
		const state = setLocalState({}, "id1", { open: true })
		expect(getLocalState(state, "id1", { open: false })).toEqual({ open: true })
	})

	it("def と保存値がマージされ、保存値が優先される", () => {
		const state = setLocalState({}, "id1", { open: true })
		const result = getLocalState(state, "id1", { open: false, count: 0 })
		expect(result).toEqual({ open: true, count: 0 })
	})

	it("set は既存のローカルステートとマージされる", () => {
		let state = setLocalState({}, "id1", { open: true })
		state = setLocalState(state, "id1", { count: 1 })
		expect(getLocalState(state, "id1", {})).toEqual({ open: true, count: 1 })
	})

	it("id が違えば干渉しない", () => {
		const state = setLocalState({}, "id1", { open: true })
		expect(getLocalState(state, "id2", { open: false })).toEqual({ open: false })
	})

	it("元の state は変更されない", () => {
		const state = { count: 1 }
		const next = setLocalState(state, "id1", { open: true })
		expect(state).toEqual({ count: 1 })
		expect(next.count).toBe(1)
	})
})
