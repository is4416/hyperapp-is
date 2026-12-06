// ---------- ---------- ---------- ---------- ----------
// import
// ---------- ---------- ---------- ---------- ----------

// hyperapp
import { Dispatch, Effect } from "hyperapp"

// hyperapp-is
import { getValue, setValue } from "./state"

// ---------- ---------- ---------- ---------- ----------
// exports
// ---------- ---------- ---------- ---------- ----------

export {
	effect_toast
}

// ---------- ---------- ---------- ---------- ----------
// implementation
// ---------- ---------- ---------- ---------- ----------

/**
 * 実行中のトーストを keyNames ごとに管理する
 * 連打された場合は、古いタイマーを破棄し、
 * 戻し先の値は最初のトーストのものを引き継ぐ
 */
interface ToastEntry {
	timer       : ReturnType<typeof setTimeout> | null
	restoreValue: any
	value       : any
}

const toasts = new Map<string, ToastEntry>()

// ---------- ---------- ---------- ---------- ----------
/**
 * 一定時間値を設定した後、元の値に戻す
 * 同じ keyNames で連続実行された場合は、前のトーストを破棄する
 */
const effect_toast = function <S> (
	props: {
		keyNames : string[]
		value    : any
		duration?: number
	}
): Effect<S> {
	const { keyNames, value, duration = 2000 } = props
	const key = JSON.stringify(keyNames)

	return (dispatch: Dispatch<S>) => {
		dispatch((state: S) => {

			// 既存のトーストがあれば、タイマーだけ破棄する
			// restoreValue は最初のトーストのものを引き継ぐ
			const existing = toasts.get(key)
			if (existing && existing.timer !== null) {
				clearTimeout(existing.timer)
			}
			const restoreValue = existing
				? existing.restoreValue
				: getValue(state, keyNames, undefined)

			// entry
			const entry: ToastEntry = {
				timer: null,
				restoreValue,
				value
			}

			entry.timer = setTimeout(() => {
				// 自分が最新のトーストでなければ何もしない
				if (toasts.get(key) !== entry) return
				toasts.delete(key)

				dispatch((state: S) => {
					if (getValue(state, keyNames, undefined) !== entry.value) return state
					return setValue(state, keyNames, entry.restoreValue)
				})
			}, duration)

			toasts.set(key, entry)

			return setValue(state, keyNames, value)
		})
	}
}
