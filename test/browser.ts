// What every browser case of Full Width shares: one way to open a page with the plugin (or without, for the baseline),
// a real session with a reader's message and a scripted answer, the geometry the layout claims, and the cleanup that
// also fails on page or server errors. Kept out of the `*.test.ts` glob on purpose: a helper, not a case.
import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	BACKGROUND_CONTEXT,
	type Context,
	type Ctx,
	idOf,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	uuidv7,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { AgentConversation, AgentKind, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ids,
	type OpenedPage,
	type OpenPageOptions,
	openPage,
	owner,
	SHOTS,
	TEST_MODEL_PROVIDER,
	TEST_PLACES,
	testModelProvider,
	thingsStore,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView, EntryRecord } from "@earendil-works/pi-roam/v1/web";

/** The plugin's folder. */
export const ROOT = fileURLToPath(new URL("../", import.meta.url));
/** The context every case's server and browser live in. */
export const CONTEXT: Context = BACKGROUND_CONTEXT;
/** The page a case uses: wide enough that Pi Roam's 832px column would leave large margins beside it. */
export const WIDE = { width: 1512, height: 982, phone: false } as const;
/** The plugins a page needs to look like a Pi in use: a model provider (past onboarding) and the places kind (a workspace). */
export const A_PI_IN_USE = [TEST_MODEL_PROVIDER, TEST_PLACES];
/** The long reader message the session sends: long enough to reach the 480px bubble cap before the plugin. */
export const SAID =
	"I want Pi chat session be full width. Currently there are too much spaces on the left and right side. I want all the components be full width in that specific chat pane.";
/** The scripted answer the faux model returns. */
export const ANSWER = "Done.";

/** Copies and chat folders each page made, removed by `finish`. */
const temps = new WeakMap<OpenedPage, string[]>();
const remember = (page: OpenedPage, path: string) => {
	const list = temps.get(page) ?? [];
	list.push(path);
	temps.set(page, list);
};

/**
 * A copy of the plugin's folder without `node_modules`: the test server refuses a plugin that contains the built-in
 * plugins' root, and a plugin's `node_modules` holds exactly that (Pi Roam's package, its `plugins/` inside).
 */
export async function copyOfPlugin(): Promise<string> {
	const copy = await mkdtemp(join(tmpdir(), "pi-roam-fullwidth-"));
	await cp(ROOT, copy, { recursive: true, filter: (source) => !source.split("/").includes("node_modules") });
	return copy;
}

/** A page with Full Width loaded beside Pi Roam's own, on a Pi in use; `plugins: []` is the bare page, without either. */
export async function openFullWidth(
	options: Partial<Pick<OpenPageOptions, "viewport" | "colorScheme" | "plugins">> = {},
): Promise<OpenedPage> {
	const plugins = options.plugins ?? [await copyOfPlugin(), ...A_PI_IN_USE];
	const page = await openPage(
		{ plugins, as: owner, viewport: options.viewport ?? WIDE, colorScheme: options.colorScheme },
		CONTEXT,
	);
	if (options.plugins === undefined) remember(page, plugins[0] as string);
	return page;
}

/** The same page without Full Width: the baseline a case compares against. */
export const openBaseline = (options: Partial<Pick<OpenPageOptions, "viewport" | "colorScheme">> = {}) =>
	openFullWidth({ ...options, plugins: [...A_PI_IN_USE] });

/** A session's main conversation, as the caller of `ctx` holds it. */
async function mainOf(session: SessionId, ctx: Ctx<PiRoamPrincipal>) {
	const list = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const [row] = (await until(list.list, (now) => now.rows.length > 0, within("the agent's row", ctx))).rows;
	const agent = await ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! });
	const main = (await until(agent.main, (key) => key !== null, within("the main conversation", ctx)))!;
	return ctx.get(AgentConversation, { session, conversation: main });
}

/** Whether a conversation's window holds the scripted final answer. */
function answered(view: ConversationView | null): boolean {
	return view?.entries.some((entry) => entry.kind === "pi.assistant" && textOf(entry) === ANSWER) ?? false;
}

/** An answer entry's text. */
function textOf(entry: EntryRecord): string | undefined {
	const message = entry.model?.[0];
	if (message?.role !== "assistant") return undefined;
	return message.content.map((part) => (part.type === "text" ? part.text : "")).join("");
}

/** A live session with Full Width's test message sent and the faux model's answer saved. */
export async function startChat(page: OpenedPage): Promise<{ readonly session: SessionId; readonly path: string }> {
	const folder = ids.folder(await mkdtemp(join(tmpdir(), "pi-roam-fullwidth-chat-")));
	remember(page, folder);
	const store = await thingsStore(page.server.host, CONTEXT);
	const person = await owner(page.server, CONTEXT);
	const by = { kind: "person", person: person.person } as const;
	const home = await store.makeWorkspace(
		{ kind: Project.name, workspace: store.pi, name: "Home", input: { folder }, by },
		CONTEXT,
	);
	const provider = await testModelProvider(page.server, { workspace: home, by: person, script: [ANSWER] }, CONTEXT);
	const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
	const made = await store.makeWorkspace(
		{ kind: SessionWorkspace.name, workspace: home, name: "Errands", input: { model }, by },
		CONTEXT,
	);
	const session = sessionOf(made);
	const client = await page.server.client(page.as, CONTEXT);
	await client.root(async (ctx) => {
		const feed = await mainOf(session, ctx);
		await withTicks(feed, "send")!.submit({ parts: [SAID], whenBusy: "steer", requestId: uuidv7() }, ctx);
	}, CONTEXT);
	await client.root(async (ctx) => {
		const read = withTicks(await mainOf(session, ctx), "read")!;
		await until(read.view, (view) => answered(view as ConversationView | null), within("the answer", ctx));
	}, CONTEXT);
	return { session, path: `/w/${store.pi}/${home}/${session}?app=pi.coding.app` };
}

/** The conversation pane's measured geometry at the viewport's current size, in CSS pixels. */
export type Geometry = {
	readonly viewportWidth: number;
	readonly transcript: { readonly left: number; readonly right: number; readonly width: number };
	readonly column: {
		readonly left: number;
		readonly right: number;
		readonly width: number;
		readonly innerWidth: number;
		readonly maxWidth: string;
		readonly paddingLeft: number;
		readonly paddingRight: number;
	};
	readonly bubble: {
		readonly left: number;
		readonly right: number;
		readonly width: number;
		readonly maxWidth: string;
	};
	readonly answer: { readonly left: number; readonly right: number; readonly width: number };
	readonly composer: { readonly left: number; readonly right: number; readonly width: number };
	readonly dock: { readonly left: number; readonly right: number; readonly width: number };
	readonly overflowX: number;
};

/** Waits until the session's transcript, user bubble, answer and composer are all drawn. */
export async function chatDrawn(page: OpenedPage): Promise<void> {
	await page.browser.wait(
		"(() => { const transcript = document.querySelector('[data-transcript]'); return transcript !== null && transcript.querySelector('[data-selectable]') !== null && transcript.querySelector('[data-transcript-user]') !== null && transcript.querySelector('[data-transcript-answer]') !== null && document.querySelector('[data-composer]') !== null; })()",
	);
}

/** Reads the conversation pane's geometry in the page now. */
export function geometry(page: OpenedPage): Promise<Geometry> {
	return page.browser.evaluate<Geometry>(`(() => {
		const transcript = document.querySelector("[data-transcript]");
		const column = transcript.querySelector("[data-selectable]");
		const bubble = transcript.querySelector("[data-transcript-user] > [class*='_bubble_']");
		const answer = transcript.querySelector("[data-transcript-answer]");
		const composer = document.querySelector("[data-composer]");
		const dock = document.querySelector("[data-main-foot]");
		const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width }; };
		const style = getComputedStyle(column);
		const paddingLeft = parseFloat(style.paddingLeft);
		const paddingRight = parseFloat(style.paddingRight);
		const t = box(transcript);
		return {
			viewportWidth: window.innerWidth,
			transcript: t,
			column: { ...box(column), innerWidth: column.clientWidth - paddingLeft - paddingRight, maxWidth: style.maxInlineSize, paddingLeft, paddingRight },
			bubble: { ...box(bubble), maxWidth: getComputedStyle(bubble).maxInlineSize },
			answer: box(answer),
			composer: box(composer),
			dock: box(dock),
			overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	})()`);
}

/** A screenshot under the shots folder, once the chat is drawn. */
export async function shot(page: OpenedPage, name: string): Promise<string> {
	await chatDrawn(page);
	const path = `${SHOTS}/${name}.png`;
	await page.browser.screenshot(path);
	return path;
}

/**
 * Ends a case: the page's errors, the server's errors and the pages' errors must all be empty (a stylesheet the CSP
 * refused, a failed load or a thrown facet shows here), then the browser and server close, and the case's temporary
 * files go, also when the check threw. Call it from `finally`.
 */
export async function finish(page: OpenedPage): Promise<void> {
	try {
		assert.deepEqual([...page.browser.errors], [], "the page logged no error or warning");
		assert.deepEqual([...page.server.errors], [], "the server logged no error");
		assert.deepEqual([...page.server.pageErrors], [], "no page error reached the server");
	} finally {
		try {
			await page.close(CONTEXT);
		} finally {
			for (const path of temps.get(page) ?? []) await rm(path, { recursive: true, force: true });
		}
	}
}
