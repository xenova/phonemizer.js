import { describe, expect, test } from "vitest";

import { spawnSync } from "child_process";

const MODULE_NAME = "phonemizer";
const IMPORTS = `{ phonemize }`;
const CODE_BODY = `
const phonemes = await phonemize("Hello world.");
process.stdout.write(phonemes.join(''));
`;

const TARGET_OUTPUT = "həlˈoʊ wˈɜːld";

const wrap_async_iife = (code) => `(async function() { ${code} })();`;

const check = (code, module = false) => {
  const args = ["-e", code];
  if (module) args.push("--input-type=module");
  const { status, stdout, stderr } = spawnSync("node", args);
  expect(stderr.toString()).toEqual(""); // No warnings or errors are printed
  expect(stdout.toString()).toEqual(TARGET_OUTPUT); // The output should match
  expect(status).toEqual(0); // The process should exit cleanly
};

describe("Testing the bundle", () => {
  test("ECMAScript Module (ESM)", () => {
    check(`import ${IMPORTS} from "${MODULE_NAME}";${CODE_BODY}`, true);
  });

  test("CommonJS (CJS) with require", () => {
    check(
      `const ${IMPORTS} = require("${MODULE_NAME}");${wrap_async_iife(CODE_BODY)}`,
    );
  });

  test("CommonJS (CJS) with dynamic import", () => {
    check(
      `${wrap_async_iife(`const ${IMPORTS} = await import("${MODULE_NAME}");${CODE_BODY}`)}`,
    );
  });
});

describe("Testing error handling in the host process", () => {
  const run = (code) => {
    const { status, stdout, stderr } = spawnSync("node", [
      "--input-type=module",
      "-e",
      `import ${IMPORTS} from "${MODULE_NAME}";${CODE_BODY}${code}`,
    ]);
    return { status, stdout: stdout.toString(), stderr: stderr.toString() };
  };

  test("Errors thrown by the host are reported as usual", () => {
    const { status, stdout, stderr } = run(
      `setTimeout(() => { throw new Error("Thrown by the host"); });`,
    );
    expect(stdout).toEqual(TARGET_OUTPUT);
    expect(stderr).toContain("Error: Thrown by the host");
    expect(status).toEqual(1);
  });

  test("The host can handle its own errors", () => {
    const { status, stdout, stderr } = run(`
process.on("uncaughtException", () => process.stdout.write(" (handled)"));
setTimeout(() => { throw new Error("Thrown by the host"); });`);
    expect(stderr).toEqual("");
    expect(stdout).toEqual(TARGET_OUTPUT + " (handled)");
    expect(status).toEqual(0);
  });
});
