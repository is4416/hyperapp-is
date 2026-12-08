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
	withLoadingDialog,
	showDialog, showInputDialog
}

// ---------- ---------- ---------- ---------- ----------
// implementation
// ---------- ---------- ---------- ---------- ----------
/**
 * タスク実行中にローディングダイアログを表示する
 * onCancel を指定した場合は、Esc キーで onCancel が呼び出される
 */
const withLoadingDialog = async function <T> (
	task     : () => Promise<T>,
	onCancel?: () => void
): Promise<T> {

	// dialog
	const dialog = document.createElement("dialog")
	dialog.className = "withLoadingDialog"

	// Esc
	let canceled = false

	dialog.addEventListener("cancel", e => {
		if (!onCancel) {
			e.preventDefault()
			return
		}

		if (canceled) return
		canceled = true

		onCancel()
	})

	dialog.style.margin          = "auto auto"
	dialog.style.padding         = "0"
	dialog.style.border          = "0"
	dialog.style.outline         = "none"
	dialog.style.backgroundColor = "transparent"

	// svg
	const svg = document.createElementNS(
		"http://www.w3.org/2000/svg",
		"svg"
	)
	svg.setAttribute("viewBox", "0 -960 960 960")
	svg.setAttribute("width", "24px")
	svg.setAttribute("height", "24px")
	svg.setAttribute("fill", "#1F1F1F")

	svg.animate(
		[
			{ transform: "rotate(0deg)" },
			{ transform: "rotate(360deg)" }
		],
		{
			duration  : 1000,
			iterations: Infinity,
			easing    : "linear"
		}
	)

	// path
	const path = document.createElementNS(
		"http://www.w3.org/2000/svg",
		"path"
	)
	path.setAttribute(
		"d",
		"M325-111.5q-73-31.5-127.5-86t-86-127.5Q80-398 80-480.5t31.5-155q31.5-72.5 86-127t127.5-86Q398-880 480-880q17 0 28.5 11.5T520-840q0 17-11.5 28.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160q133 0 226.5-93.5T800-480q0-17 11.5-28.5T840-520q17 0 28.5 11.5T880-480q0 82-31.5 155t-86 127.5q-54.5 54.5-127 86T480.5-80Q398-80 325-111.5Z"
	)

	// span
	const span = document.createElement("span")
	span.textContent = "Loading..."

	span.style.marginLeft = "0.5rem"

	// append
	svg.appendChild(path)

	dialog.appendChild(svg)
	dialog.appendChild(span)

	// result
	let timerID: number | undefined = undefined

	try {
		timerID = setTimeout(() => {
			document.body.appendChild(dialog)

			try {
				dialog.showModal()
			} catch {
				dialog.remove()
			}
		}, 250)

		return await task()

	} finally {

		// clear timer
		if (timerID !== undefined) {
			clearTimeout(timerID)
			timerID = undefined
		}

		// remove dialog
		if (dialog.open) dialog.close()
		dialog.remove()
	}
}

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
	}
): Promise<R | undefined> {

	// variable
	const { view, init = {} as S, subscriptions, esc = true, backdrop = false } = props

	// initialize
	const dialog = document.createElement("dialog")
	const node = document.createElement("div")

	if (!esc) dialog.setAttribute("closedBy", "none")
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
		[key: string] : any
	}
): Promise<R | undefined> {

	// variable
	const { names, caption = null, init, subscriptions, esc = true, backdrop = true } = props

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
		init, subscriptions, esc, backdrop,
		view: ({ resolve }) => {

			// action_submit
			const action_submit = (_: {}, e: Event) => {
				e.preventDefault()

				const data = new FormData(e.currentTarget as HTMLFormElement)
				resolve(Object.fromEntries(data) as R)
			}

			// vnode
			return div({ ...deleteKeys(props, "names", "caption", "init", "subscriptions", "esc", "backdrop") },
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
