import test from "node:test";
import assert from "node:assert/strict";
import { SENDER_PHONE, shippingDetails, invalidShippingField, renderShippingLabel } from "../src/shippingLabelCanvas.js";

const draft = {
  id: " Ext-007 ", phone: "+٩٦٨ (۹۱۲۳) ٤٥٦٧", senderPhone: " ٩٢٣٤-٥٦٧٨ ",
  deliveryArea: "  مسقط،   الخوير ", deliveryPaid: false, customer: "", orderType: "", jackets: "",
};

test("both phones accept Arabic digits and sender changes stay local to the label", () => {
  const label = shippingDetails({...draft, status: 10});
  assert.deepEqual(label, {id: "Ext-007", phone: "+96891234567", senderPhone: "92345678",
    deliveryArea: "مسقط، الخوير", deliveryPaid: false, customer: "", orderType: "", jackets: ""});
  assert.equal(invalidShippingField(label), null);
  assert.equal(SENDER_PHONE, "72511952");
});

test("both phones, a reference, an area and a payment choice are required", () => {
  for (const [key, value] of [
    ["id", "  "], ["phone", ""], ["phone", "123"], ["phone", "1234567abc"],
    ["senderPhone", " "], ["senderPhone", "abcdefg"], ["senderPhone", "123"],
    ["deliveryArea", "  "], ["deliveryPaid", null], ["deliveryPaid", "false"],
    ["jackets", "1.2"], ["jackets", "-1"],
  ]) {
    assert.equal(invalidShippingField(shippingDetails({...draft, [key]: value})), key);
  }
});

function artwork(label) {
  const texts = [], bars = [];
  const context = {
    fillRect(...args){bars.push(args);}, strokeRect(){assert.fail("The label must not have an outer frame");},
    beginPath(){}, moveTo(){}, lineTo(){}, stroke(){},
    drawImage(){}, save(){}, restore(){}, fillText(...args){texts.push(args);},
  };
  const canvas = {getContext: () => context};
  renderShippingLabel(label, {}, true, canvas);
  assert.deepEqual([canvas.width, canvas.height], [768, 1152]);
  return {texts, bars};
}

test("custom and warehouse artwork is identical except for the editable sender", () => {
  for (const paid of [true, false]) {
    const details = shippingDetails({...draft, deliveryPaid: paid, customer: "أحمد", jackets: "٣", orderType: "Hoodie"});
    const warehouse = artwork({...details, senderPhone: undefined, jackets: 3});
    const custom = artwork(details);
    const texts = custom.texts.map(([text]) => text);
    for (const value of ["92345678", "+96891234567", "EXT-007", "مسقط، الخوير", "أحمد", "3", "هودي",
      paid ? "التوصيل مدفوع" : "التوصيل غير مدفوع", paid ? "DELIVERY PAID" : "DELIVERY UNPAID"]) {
      assert.ok(texts.includes(value));
    }
    assert.ok(!texts.includes(SENDER_PHONE));
    assert.ok(custom.bars.length > 1);
    assert.deepEqual(artwork({...details, senderPhone: SENDER_PHONE}), warehouse);
  }
});
