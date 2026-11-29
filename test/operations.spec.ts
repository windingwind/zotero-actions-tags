import {
  ActionEventTypes,
  ActionOperationTypes,
  addAction,
  createItem,
  getPlugin,
} from "./utils";

async function runForItem(key: string, item: Zotero.Item) {
  await getPlugin().api.actionManager.dispatchActionByKey(key, {
    itemID: item.id,
    triggerType: "menu",
  });
}

describe("Operations", function () {
  it("keeps actions added in the same millisecond apart", function () {
    const keys = new Set(
      Array.from({ length: 20 }, () =>
        addAction({ operation: ActionOperationTypes.add, data: "x" }),
      ),
    );
    assert.equal(keys.size, 20);
  });

  it("adds, removes, and toggles comma-separated tags", async function () {
    const item = await createItem();
    const add = addAction({
      operation: ActionOperationTypes.add,
      data: "a, b",
    });
    const remove = addAction({
      operation: ActionOperationTypes.remove,
      data: "a",
    });
    const toggle = addAction({
      operation: ActionOperationTypes.toggle,
      data: "b, c",
    });

    await runForItem(add, item);
    await runForItem(remove, item);
    await runForItem(toggle, item);

    const tags = item
      .getTags()
      .map((tag) => tag.tag)
      .filter((tag) => ["a", "b", "c"].includes(tag))
      .sort();
    assert.deepEqual(tags, ["c"]);
  });

  it("runs scripts with the item, the items, and the trigger type", async function () {
    const item = await createItem();
    const key = addAction({
      event: ActionEventTypes.none,
      operation: ActionOperationTypes.script,
      data: `item?.setField("extra", triggerType + ":" + items.length); await item?.saveTx();`,
    });

    await getPlugin().api.actionManager.dispatchActionByKey(key, {
      itemID: item.id,
      itemIDs: [item.id],
      triggerType: "menu",
    });

    assert.equal(item.getField("extra"), "menu:1");
  });
});
