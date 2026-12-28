import { ANCHORS, EXPLORER_URL, SOROBANSCAN_SKILL_URL } from "../links";

/**
 * What the API is today (akot, 2026-12-01): sold only through agentic payments, one request at a
 * time through x402 with no key, on mainnet and on testnet. The three routes are
 * soroban-block-explorer task 0682's; the design's access-model placeholder is answered by the
 * third point.
 */
const POINTS = [
  "Skip running and maintaining your own Soroban indexer",
  "Decoded transactions, contract events and contract interfaces, not raw XDR",
  "No API key, no sign-up: each request is paid in USDC through x402, made for AI agents",
  "Mainnet data for mainnet USDC, 0.001 USDC a request; testnet data for free testnet USDC at api-testnet.sorobanscan.com",
];

/** A key of the preview's JSON, in the accent. */
const key = (name: string) => <span className="preview-key">{`"${name}"`}</span>;

/**
 * A paid call and its answer, as the live route gives it. The `<pre>` scrolls sideways inside
 * itself on a phone, so it takes the keyboard's focus, to be scrolled by keys too, and is a region
 * named by its bar's label, which is what a screen reader says on landing there.
 */
function Preview() {
  return (
    <div className="preview">
      <div className="preview-bar">
        <span id="ssa-preview-name" className="preview-name">
          soroban-scan-api
        </span>
        <span className="preview-note">Mainnet · 0.001 USDC a request</span>
      </div>
      <pre tabIndex={0} role="region" aria-labelledby="ssa-preview-name">
        <span className="preview-prompt">$</span>
        {" curl -i https://api.sorobanscan.com/x402/v1/contracts/C…/events\n\n"}
        <span className="preview-prompt"># 402 Payment Required: 0.001 USDC</span>
        {"\n"}
        <span className="preview-ok"># paid through x402: 200 OK</span>
        {"\n{\n  "}
        {key("data")}
        {": [\n    {\n      "}
        {key("transaction_hash")}
        {': "[TX_HASH]",\n      '}
        {key("ledger_sequence")}
        {": [LEDGER],\n      "}
        {key("topics")}
        {': [{"type": "sym", "value": "transfer"}, …],\n      '}
        {key("data")}
        {': {"type": "i128", "value": "10000"}\n    }\n  ]\n}'}
      </pre>
    </div>
  );
}

/**
 * The third product. Its head has a pill beside the eyebrow, which `SectionHead` doesn't, so the
 * head is written here with the same classes.
 */
export function SorobanScanApi() {
  return (
    <section id={ANCHORS.sorobanScanApi} aria-labelledby="ssa-title" className="wrap section ssa">
      <div className="ssa-copy">
        <div className="section-head ssa-head">
          <div className="ssa-tag">
            <p className="eyebrow">Soroban Scan API</p>
            <span className="pill pill-lg pill-live">LIVE ON MAINNET AND TESTNET</span>
          </div>
          <h2 id="ssa-title">The explorer’s index, as an API</h2>
          <p className="section-lead">
            Soroban Scan indexes every contract, invocation and event on Stellar. Agents and scripts
            buy that index one request at a time: a transaction, a contract’s events or its
            interface, paid in USDC through x402.
          </p>
        </div>
        <ul className="ssa-points">
          {POINTS.map((point) => (
            <li key={point}>
              <span aria-hidden="true">→</span>
              {point}
            </li>
          ))}
        </ul>
        <div className="btn-row">
          <a className="btn btn-primary" href={SOROBANSCAN_SKILL_URL}>
            Agent skill
          </a>
          <a className="btn btn-ghost" href={EXPLORER_URL}>
            Open the explorer
          </a>
        </div>
      </div>
      <Preview />
    </section>
  );
}
