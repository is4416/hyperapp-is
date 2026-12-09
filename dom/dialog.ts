// ---------- ---------- ---------- ---------- ----------
// import
// ---------- ---------- ---------- ---------- ----------

// hyperapp
import type { VNode, Effect, Subscription } from "hyperapp"
import { app } from "hyperapp"

// hyperapp-is
import { el, deleteKeys } from "../index"

// ---------- ---------- ---------- ---------- ----------
// exports
// ---------- ---------- ---------- ---------- ----------

export {
	showDialog, showInputDialog, withLoadingDialog,
}

// ---------- ---------- ---------- ---------- ----------
// implementation
// ---------- ---------- ---------- ---------- ----------
/**
 * ダイアログを作成し、結果を Promise で取得する
 */
const showDialog = async function <S = {}, R = Record<string, any>> (
	props: {
		view: (
			props: {
				state  : S,
				resolve: (value ?: R) => void,
				reject : (reason?: any) => void
			}
		) => VNode<S>
		init         ?: S | [S, Effect<S>]
		subscriptions?: (state: S) => Subscription<S>[]
		esc          ?: boolean
		backdrop     ?: boolean
		signal       ?: AbortSignal
	}
): Promise<R | undefined> {

	// variable
	const { view, init = {} as S, subscriptions, esc = true, backdrop = false, signal } = props

	// aborted signal
	if (signal?.aborted) return undefined
	let onAbort: (() => void) | undefined

	// initialize
	const dialog = document.createElement("dialog")
	const node = document.createElement("div")

	if (!esc) dialog.setAttribute("closedby", "none")
	dialog.style.padding = "0"
	dialog.appendChild(node)
	document.body.appendChild(dialog)

	try {
		return await new Promise<R | undefined>((resolve, reject) => {
			const dispatch = app({
				node, init, subscriptions,
				view: (state: S) => view({ state, resolve, reject })
			})

			// close
			const close = () => dispatch(() => {
				resolve(undefined)
				return undefined as unknown as S
			})

			// signal
			onAbort = close
			signal?.addEventListener("abort", close, { once: true })

			// cancel: return undefined
			dialog.addEventListener("cancel", e => {
				e.preventDefault()
				if (esc) close()
			})

			// close
			dialog.addEventListener("close", () => close())

			// backdrop: return undefined
			if (backdrop) {
				dialog.addEventListener("pointerdown", e => {
					if (e.target === dialog) close()
				})
			}

			dialog.showModal()
		})
	} finally {
		if (onAbort) signal?.removeEventListener("abort", onAbort)
		dialog.remove()
	}
}

// ---------- ---------- ---------- ---------- ----------
// showInputDialog
// ---------- ---------- ---------- ---------- ----------
/**
 * showDialog をベースにしたインプットダイアログ
 */
const showInputDialog = async function <S, R = Record<string, any>> (
	props: {
		names         : { [name: string]: any }
		caption      ?: any
		init         ?: S | [S, Effect<S>]
		subscriptions?: (state: S) => Subscription<S>[]
		esc          ?: boolean
		backdrop     ?: boolean
		signal       ?: AbortSignal
		[key: string] : any
	}
): Promise<R | undefined> {

	// variable
	const { names, caption = null, init, subscriptions, esc = true, backdrop = true, signal } = props

	// vnodes
	const div    = el("div")
	const header = el("header")
	const form   = el("form")
	const label  = el("label")
	const span   = el("span")
	const input  = el("input")
	const button = el("button")

	// result
	return showDialog({
		init, subscriptions, esc, backdrop, signal,
		view: ({ resolve }) => {

			// action_submit
			const action_submit = (_: {}, e: Event) => {
				e.preventDefault()

				const data = new FormData(e.currentTarget as HTMLFormElement)
				resolve(Object.fromEntries(data) as R)
			}

			// vnode
			return div({ ...deleteKeys(props, "names", "caption", "init", "subscriptions", "esc", "backdrop", "signal") },
				caption ? header({}, caption) : null,
				form({
					onsubmit: action_submit
				},
					...Object.entries(names).flatMap(([name, val]) => {
						const { value = "", ...attrs } = typeof val === "object" && val !== null
							? val
							: { value: val }
						return [
							label({},
								span({}, name),
								input({
									type: "text",
									name, value,
									...attrs
								})
							)
						]
					}),

					// cancel
					button({
						type   : "button",
						onclick: () => resolve(undefined)
					}, "Cancel"),

					// submit
					button({
						type: "submit"
					}, "Submit")
				)
			)
		}
	})
}

// ---------- ---------- ---------- ---------- ----------
/**
 * タスク実行中にローディングダイアログを表示する
 *
 * - task               : 実行するタスク
 * - props.onCancel     : 指定した場合、ESCキーを押すと、ダイアログを閉じて呼び出される
 * - props.delay        : ダイアログを出すまでの遅延時間 (default 250 ms)
 * - props.view         : 指定した場合、表示するダイアログ
 * - props.init         : 指定した場合、初期化する値
 * - props.subscriptions: 指定した場合、サブスクリプション
 */
const withLoadingDialog = async function <T, S = {}> (
	task : () => Promise<T>,
	props?: {
		onCancel     ?: () => void
		delay        ?: number
		view         ?: (state: S) => VNode<S>
		init         ?: S | [S, Effect<S>]
		subscriptions?: (state: S) => Subscription<S>[]
		[key: string] : any
	}
): Promise<T> {

	// variable
	const { onCancel, delay = 250, view, init = {} as S | [S, Effect<S>], subscriptions } = props ?? {}

	// default_view
	const default_view = (state: S): VNode<S> => {
		const div              = el("div")
		const svg              = el("svg")
		const path             = el("path")
		const span             = el("span")
		const animateTransform = el("animateTransform")

		return div({ ...deleteKeys(props ?? {}, "onCancel", "delay", "view", "init", "subscriptions") },
			span({}, "Loading..."),
			svg({
				viewBox: "0 -960 960 960",
				width  : "24px",
				height : "24px",
				fill   : "#1F1F1F"
			},
				path({
					d: "M325-111.5q-73-31.5-127.5-86t-86-127.5Q80-398 80-480.5t31.5-155q31.5-72.5 86-127t127.5-86Q398-880 480-880q17 0 28.5 11.5T520-840q0 17-11.5 28.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160q133 0 226.5-93.5T800-480q0-17 11.5-28.5T840-520q17 0 28.5 11.5T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480.5-80Q398-80 325-111.5Z"
				},
					animateTransform({
						attributeName: "transform",
						type         : "rotate",
						from         : "0 480 -480",
						to           : "360 480 -480",
						dur          : "1s",
						repeatCount  : "indefinite"
					})
				),
			)
		)
	}

	const controller = new AbortController()

	let finished = false

	const timerID = setTimeout(() => {
		showDialog({
			view: ({ state }): VNode<S> => view ? view(state) : default_view(state),
			init, subscriptions,
			esc     : !!onCancel,
			backdrop: false,
			signal  : controller.signal
		}).then(res => {
			if (!finished) onCancel?.()
		})
	}, delay)

	try {
		return await task()
	} finally {
		finished = true
		clearTimeout(timerID)
		controller.abort()
	}
}
