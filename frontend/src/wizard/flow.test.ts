import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  answersKey,
  chooseScreen,
  chooseState,
  editQuestion,
  goBack,
  initialFlow,
  pendingQuestions,
  prefillFor,
  skipQuestion,
} from "./flow";

const queue = (...fields: string[]) =>
  fields.map((field) => ({ field, label: field, schemeIds: [] }));

/** gender answered, age skipped, bank account answered. */
const started = () => {
  let flow = chooseState(initialFlow, "KA");
  flow = answerQuestion(flow, "gender", "female");
  flow = skipQuestion(flow, "age");
  return answerQuestion(flow, "has_bank_account", true);
};

describe("answering and skipping", () => {
  it("records answers and the order they were asked", () => {
    const flow = started();
    expect(flow.answers).toEqual({ gender: "female", has_bank_account: true });
    expect(flow.skipped).toEqual(["age"]);
    expect(flow.history).toEqual(["gender", "age", "has_bank_account"]);
  });

  it("starts from scratch when a state is chosen", () => {
    expect(chooseState(started(), "RJ")).toEqual({ ...initialFlow, stateCode: "RJ" });
  });

  it("turns a skipped question into an answer, and an answer into a skip", () => {
    const answered = answerQuestion(started(), "age", 66);
    expect(answered.skipped).toEqual([]);
    expect(answered.answers.age).toBe(66);

    const skipped = skipQuestion(started(), "gender");
    expect(skipped.answers.gender).toBeUndefined();
    expect(skipped.skipped).toEqual(["age", "gender"]);
  });
});

describe("goBack", () => {
  it("reopens the last question and remembers its answer", () => {
    const flow = goBack(started());
    expect(flow.forced).toBe("has_bank_account");
    expect(flow.answers).toEqual({ gender: "female" });
    expect(flow.history).toEqual(["gender", "age"]);
    expect(prefillFor(flow, "has_bank_account")).toBe(true);
  });

  it("reopens a skipped question and walks back to the state screen", () => {
    let flow = goBack(goBack(started()));
    expect(flow.forced).toBe("age");
    expect(flow.skipped).toEqual([]);

    flow = goBack(flow);
    expect(flow.forced).toBe("gender");
    expect(prefillFor(flow, "gender")).toBe("female");

    expect(goBack(flow)).toEqual(initialFlow);
  });

  it("cancels a change from the review screen without touching any answer", () => {
    const before = started();
    const editing = editQuestion(before, "gender");
    expect(editing.forced).toBe("gender");
    expect(prefillFor(editing, "gender")).toBe("female");
    expect(goBack(editing)).toEqual(before);
  });

  it("replaces an answer changed from review and moves it to the end of the history", () => {
    const flow = answerQuestion(editQuestion(started(), "gender"), "gender", "male");
    expect(flow.answers.gender).toBe("male");
    expect(flow.history).toEqual(["age", "has_bank_account", "gender"]);
    expect(flow.forced).toBeNull();
    expect(flow.fromReview).toBe(false);
  });

  it("forgets a remembered answer once the question is answered again", () => {
    const flow = answerQuestion(goBack(started()), "has_bank_account", false);
    expect(flow.remembered).toEqual({});
    expect(flow.answers.has_bank_account).toBe(false);
  });
});

describe("pendingQuestions", () => {
  it("leaves out skipped and answered fields", () => {
    const pending = pendingQuestions(
      started(),
      queue("age", "gender", "is_bpl_household", "has_bank_account"),
    );
    expect(pending).toEqual(["is_bpl_household"]);
  });
});

describe("chooseScreen", () => {
  const flow = chooseState(initialFlow, "KA");

  it("shows the state screen first", () => {
    expect(chooseScreen(initialFlow, null, false)).toEqual({ kind: "state" });
  });

  it("waits for the server, and reports a failure", () => {
    expect(chooseScreen(flow, null, false)).toEqual({ kind: "loading" });
    expect(chooseScreen(flow, null, true)).toEqual({ kind: "error" });
  });

  it("asks the first pending question with its position", () => {
    const afterOne = answerQuestion(flow, "gender", "male");
    expect(chooseScreen(afterOne, ["age", "has_bank_account"], false)).toEqual({
      kind: "question",
      field: "age",
      position: 2,
      total: 3,
    });
  });

  it("shows the review when nothing is pending", () => {
    expect(chooseScreen(answerQuestion(flow, "gender", "male"), [], false)).toEqual({
      kind: "review",
    });
  });

  it("shows a forced question straight away, even while loading", () => {
    const forced = goBack(answerQuestion(flow, "gender", "male"));
    expect(chooseScreen(forced, null, false)).toEqual({
      kind: "question",
      field: "gender",
      position: 1,
      total: 1,
    });
  });
});

describe("answersKey", () => {
  it("does not depend on the order the answers were given in", () => {
    expect(answersKey("KA", { a: 1, b: true })).toBe(answersKey("KA", { b: true, a: 1 }));
  });

  it("differs for another state or other answers", () => {
    expect(answersKey("KA", { a: 1 })).not.toBe(answersKey("RJ", { a: 1 }));
    expect(answersKey("KA", { a: 1 })).not.toBe(answersKey("KA", { a: 2 }));
  });
});
