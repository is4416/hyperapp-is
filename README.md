# hyperapp-is

hyperapp 用ユーティリティ集

ライブラリ名の is は、is4416 の is です\
自分用に作成しているユーティリティをまとめたライブラリです

---

## ファイル構成

```
index.ts: エクスポートの一覧

[core]
  ├ state.ts    : state 操作に関するもの
  ├ component.ts: VNode の作成に関するもの
  └ effects.ts  : Effectに関するもの

[dom]
  ├ utils.ts : DOM 操作に関するユーティリティ
  └ dialog.ts: DOM を利用したダイアログ

[animation]
  ├ raf.ts       : requestAnimationFrame を state と連携する仕組み
  ├ easing.ts    : イージング関数集
  └ properties.ts: raf.tsを利用した CSS アニメーション
```

---

## 関数一覧 (interfaceは省略)

**core**
- state    : getValue, setValue, getLocalState, setLocalState, createLocalKey
- component: el, concatAction, getClassList, deleteKeys
- effects  : effect_toast

**dom**
- utils : d, css, getScrollMargin
- dialog: showDialog, showInputDialog, withLoadingDialog

**animation**
- raf       : RAFTask, subscription_RAFManager
- easing    : progress_easing
- properties: createRAFProperties, effect_RAFProperties

---

## 使い方

**core**

- `getValue`, `setValue`: keyNames には、取得・設定したい値までのパス

> ステートの構造に依存せずに目的の値が取得・設定できます\
> 汎用コンポーネントの作成に利用できます

例
```js
const state = {
	title: "ユーザー情報",
	user: {
		name: "青年",
		age : 20
	}
}

const title = getValue(state, ["title"], "タイトル情報")  // res: ユーザー情報
const name  = getValue(state, ["user", "name"], "名無し") // res: 青年
const age   = getValue(state, ["user", "age"], 0)         // res: 20
```

---

- `getLocalState`, `setLocalState`: ローカルステートのように値を取得・設定できます
- `createLocalKey` は、基本的には内部で使うための関数ですが、外部からも利用可能です

> `setLocalState` は、メインステートに追加ツリーを追加します\
> ユーザーはメインステートの改変を意識することなく、ローカルステートのように値を取得・設定できます\
> 汎用コンポーネントの作成で、ローカルステートが欲しいときに利用できます

例
```ts
interface LocalState {
	color?: string
	size ?: number
}

const localState = getLocalState(state, name, {
	color: "red"
}) // res: { color: "red" }

const newState = setLocalState(state, name, {
	color: "blue",
	size : 180
})

/* res:
	{
		title: "ユーザ情報",
		user : {
			name: "青年",
			age : 20
		},
		local_key_青年: {
			color : "blue",
			size  : 180
		}
	}
*/
```

---

- `el`: hyperapp の `h` 関数のラッパーです

> text関数の省略や、配列の省略などが可能です\
> JSXを使用する場合は、出番がありません

例
```ts
const body = el("body")
const div  = el("div")

const vnode = body({},
	div({}, "タイトル行"),
	div({}, "メイン")
)
```

---

- deleteKeys  : props から指定したキーを削除します
- getClassList: props からクラスリストを取得します
- concatAction: アクションを結合します

> 汎用コンポーネントを作成する場合などに使用できます

例
```ts
const button = el("button")

const MyButton = function <S> (
	props: {
		state: S
		onclick?: (state: S, e: Event) => S | [S, Effect<S>],
		keyNames: string[] // number までのパス
		[key: string]: any
	},
	child: any
): VNode<S> {
	const { state, onclick, keyNames } = props
	const classList = getClassList(props)

	// action
	const action_click = (state: S, e: Event) => {
		const count = getValue(state, keyNames, 0)
		const newState = setValue(state, keyNames, count + 1)

		// ユーザーが指定したアクションとの結合
		return concatAction(onclick, newState, e)
	}

	// vnode
	return button({
		type: "button",
		...deleteKeys(props, "state", "keyNames"),       // DOM に設定しない値を削除
		class  : classList.concat("MyButton").join(" "), // 取得したクラス名に MyButton を追加
		onclick: action_click
	}, child)
}
```

---

- effect_toast: 設定した値を、一定時間経過後に元に戻します

例
```ts
const action = (state: S) => {
	return [
		{
			...state,
			message: "ready"
		},
		effect_toast({
			keyNames: ["message"],
			value   : "toast message",
			duration: 1000
		})
	]
}
```

> `message` に 1秒間 "toast message" と表示された後\
> "ready" という値に戻ります

---

**dom**

- d: DOM 作成用のラッパー

> HTMLElement を作成し、プロパティの設定・子ノードの追加・親ノードへの追加をまとめて行います

引数
- parent    : 親ノードを指定した場合、作成した要素を追加します
- tag       : タグ名
- properties: プロパティ
- children  : 子ノードまたは文字列等

---

- css: DOM へ CSS を設定するラッパー

> 要素に複数の CSS スタイルをまとめて設定します

例: d, css
```ts
// create dom tree
const header = d(null, "header", {}, "ヘッダー")
const div    = d(null, "div", {}, "body", "コンテンツ")
const dialog = d(document.body, "dialog", { id: "dialogWindow" },
	header,
	div
)

// set style
css(dialog, {
	margin      : "auto auto",
	maxWidth    : "90vw",
	borderRadius: "1rem"
})
css(header, {
	position: "sticky",
	top     : "0"
})
css(div, {
	overflow: "auto"
})

// dialog 表示
dialog.showModal()
```

---

- getScrollMargin: スクロール状態を取得

> 無限スクロールなどに利用できます

例:
```ts
const action = (state: S, e: Event) => {
	const scrollMargin = getScrollMargin(e)

	if (scrollMargin.bottom < 100) {
		// 残り 100px で、アイテムの追加処理などを実行
		const newState = {
			...state,
			count: state.count + 10
		}
		return newState
	}

	return state
}
```

---

- showDialog: ダイアログを作成し、結果を Promise で取得します

Hyperapp の VNode を利用してダイアログの内容を作成できます。  
form を使用した場合、ステートを省略できる場合が多いでしょう。  
キャンセルした場合は undefined を返します。

例
```tsx
const res = await showDialog({
	view: ({ resolve }) => (<div>
		<button onclick = {
			state => {
				resolve({ status: "ok" })
				return state
			}
		}>ok</button>
		<button onclick = {
			state => {
				resolve({ status: "cancel" })
				return state
			}
		}>cancel</button>
	</div>)
})
```

---

- showInputDialog: showDialog をベースにしたインプットダイアログ

```ts
const showInputDialog = async function <S, R = Record<string, any>> (
	props: {
		names         : { [name: string]: any }
		caption      ?: any
		init         ?: S | [S, Effect<S>]
		subscriptions?: (state: S) => Subscription<S>[]
		esc          ?: boolean
		backdrop     ?: boolean
		signal       ?: AbortSignal
		[key: string] : any // プロパティの追加
	}
): Promise<R | undefined>
```

- names  : 入力項目名と初期値を設定してください
- caption: ダイアログのタイトル。string / VNode など何でも可
- その他のプロパティ: 外側の div に渡されます

---

- withLoadingDialog: showDialog をベースにしたローディングダイアログ

> task 実行中、ローディングダイアログを表示します

propsなどは、コードを確認してください

例
```ts
const json = await withLoadingDialog(async () => {
	const res = await fetch("/api/hoge")
	if (!res.ok) throw new Error("error: task")
	return res.json()
}, {
	id: "id"
})
```

**CSS Sample**
```css
dialog:has(#id) {
	margin          : auto auto;
	border          : none;
	outline         : none;
	background-color: transparent;
}

#id {
	display    : flex;
	align-items: center;

	> svg {
		margin-left: 5px;
	}
}
```

---

**animation**

- subscription_RAFManager: RAFTask 配列の実行を管理するサブスクリプション

> ステートに `RAFTask[]` の配列を用意します\
> `RAFTask` が追加されると、自動的にタスクの実行管理を開始します\
> タスクが完了すると、自動的に `RAFTask[]` から削除されます

例:
```ts
app({
	node,
	init: [
		{
			tasks  : [] as RAFTask[],
			message: ""
		},
		(dispatch: Dispatch<S>) => {
			const newTask = new RAFTask({
				id      : "uniqueID",
				duration: 2000,
				action  : (state: S, task: RAFTask<S>) => {
					return {
						...state,
						message: `progress = ${ task.progress }`
					}
				}
			})
			dispatch((state: S) => ({
				...state,
				tasks: [newTask]
			}))
		}
	],
	view,
	subscriptions: (state: S) => [
		subscription_RAFManager(state, ["tasks"])
	]
})
```

`RAFTask` クラスの作成には、最低限次の項目を設定する必要があります

- id: タスク管理用のユニークIDを設定してください。DOMのIDとは関係ありません
- duration: 実行時間をミリ秒で指定してください
- action: 1フレームごとの処理内容を指定します。進捗状況は `RAFTask.progress` から取得できます

---

- effect_RAFProperties: RAFTask を利用して CSS プロパティをアニメーションする Effect

> CSSProperty により、複数の CSS アニメーションを同時処理することが可能です

例:
```ts
	const action = (state: S) => {
		const property: CSSProperty = {
			"button": {
				"font-size": (progress: number) => `${ 1 + 1 * progress }rem`,
				"color"    : (progress: number) => `rgb(${ 255 * progress }, 0, 0)`
			}
		}

		return [state, effect_RAFProperties({
			id        : "uniqueID",
			keyNames  : ["tasks"],
			duration  : 1000,
			properties: [ property ]
		})]
	}
```

> すべてのボタンに対して、1秒かけて文字サイズを拡大し、文字色を赤へ変化させるアニメーションのサンプルです
