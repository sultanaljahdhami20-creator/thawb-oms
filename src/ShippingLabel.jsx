import { useEffect, useLayoutEffect, useRef, useState } from "react";
import UIIcon from "./UIIcon";
import {
  SENDER_PHONE, ORDER_TYPES_AR, ORDER_TYPES_EN, invalidShippingField, loadLabelLogo, renderShippingLabel, shippingDetails,
} from "./shippingLabelCanvas";
import "./shippingLabel.css";

const empty = {
  id: "", phone: "", senderPhone: SENDER_PHONE, deliveryArea: "", deliveryPaid: null,
  customer: "", orderType: "", jackets: "",
};

export default function ShippingLabel({rtl, t, title, saving, onSave, onPrint}) {
  const [draft, setDraft] = useState(empty);
  const [error, setError] = useState(null);
  const [logo, setLogo] = useState(null);
  const preview = useRef(null);

  useEffect(() => {
    let active = true;
    loadLabelLogo().then(img => { if (active) setLogo(img); })
      .catch(() => { if (active) setLogo(false); });
    return () => { active = false; };
  }, []);

  useLayoutEffect(() => {
    if (logo) renderShippingLabel(shippingDetails(draft), logo, rtl, preview.current);
  }, [draft, logo, rtl]);

  function change(key, value) {
    setDraft({...draft, [key]: value});
    if (key === error) setError(null);
  }

  function submit(event) {
    event.preventDefault();
    if (!logo || saving) return;
    const label = shippingDetails(draft);
    const key = invalidShippingField(label);
    if (key) {
      setError(key);
      event.currentTarget.querySelector(`[name="${key}"]`).focus();
      return;
    }
    if (event.nativeEvent.submitter?.value === "print") onPrint(label);
    else onSave(label);
  }

  const errors = {
    id: rtl ? "أدخل رقم الطلب." : "Enter the order number.",
    phone: rtl ? "أدخل رقم المستلم من ٧ إلى ١٥ رقماً." : "Enter a recipient phone number with 7 to 15 digits.",
    senderPhone: rtl ? "أدخل رقم المرسل من ٧ إلى ١٥ رقماً." : "Enter a sender phone number with 7 to 15 digits.",
    jackets: rtl ? "أدخل عدداً صحيحاً أكبر من صفر أو اترك الخانة فارغة." : "Enter a positive whole number or leave the count blank.",
    deliveryArea: rtl ? "أدخل منطقة التوصيل." : "Enter the delivery area.",
    deliveryPaid: rtl ? "اختر حالة دفع التوصيل." : "Select the delivery payment status.",
  };
  function field(key, caption, placeholder, maxLength, optional = false) {
    const phone = key === "phone" || key === "senderPhone";
    return <label>
      <span>{caption}{optional && <small> {rtl ? "(اختياري)" : "(optional)"}</small>}</span>
      <input name={key} type={phone ? "tel" : "text"} required={!optional}
        inputMode={key === "jackets" ? "numeric" : undefined}
        list={key === "orderType" ? "shipping-types" : undefined}
        dir={phone || key === "id" || key === "jackets" ? "ltr" : "auto"} placeholder={placeholder}
        maxLength={maxLength} value={draft[key]} onChange={e => change(key, e.target.value)}
        aria-invalid={error === key} aria-describedby={error === key ? "shipping-error" : undefined}/>
    </label>;
  }
  const previewTitle = rtl ? "معاينة الليبل" : "Label preview";

  return <section className="shipping-label">
    <style media="print">{'@page { size: 4in 6in; margin: 0; }'}</style>
    <form autoComplete="off" noValidate onSubmit={submit} onReset={() => {
      setDraft(empty);
      setError(null);
    }}>
      <header>
        <h1>{title}</h1>
        <p>{rtl ? "للطباعة فقط. لن يُنشأ طلب أو تُحفظ البيانات في النظام." :
          "For printing only. No order is created and no details are stored."}</p>
      </header>
      <div className="shipping-fields">
        {field("id", t.orderNum, "EXT-001", 40)}
        {field("customer", rtl ? "اسم المستلم" : "Recipient name", "", 60, true)}
        {field("phone", rtl ? "رقم المستلم" : "Recipient phone", "9123 4567", 30)}
        {field("senderPhone", rtl ? "رقم المرسل" : "Sender phone", "", 30)}
        {field("deliveryArea", t.deliveryArea, rtl ? "مسقط، الخوير" : "Al Khuwair, Muscat", 80)}
        {field("orderType", rtl ? "نوع الطلب" : "Order type", "", 40, true)}
        <datalist id="shipping-types">
          {(rtl ? ORDER_TYPES_AR : ORDER_TYPES_EN).map(type => <option value={type} key={type}/>)}
        </datalist>
        {field("jackets", rtl ? "عدد الجاكيتات" : "Jackets", "", 5, true)}
      </div>
      <fieldset aria-describedby={error === "deliveryPaid" ? "shipping-error" : undefined}>
        <legend>{t.deliveryPayment}</legend>
        <div>
          {[true, false].map(paid => <label key={String(paid)}>
            <input type="radio" name="deliveryPaid" required value={String(paid)}
              checked={draft.deliveryPaid === paid} onChange={() => change("deliveryPaid", paid)}/>
            {paid ? (rtl ? "مدفوع" : "Paid") : (rtl ? "غير مدفوع" : "Unpaid")}
          </label>)}
        </div>
      </fieldset>
      {error && <strong role="alert" id="shipping-error">{errors[error]}</strong>}
      {logo === false && <strong role="alert">{rtl ? "تعذّر تحميل الشعار. أعد فتح الصفحة." : "Logo failed to load. Reopen this page."}</strong>}
      <footer>
        <button type="submit" value="pdf" disabled={!logo || saving}>
          <UIIcon name="download"/>{saving ? (rtl ? "جارٍ التجهيز…" : "Preparing…") : (rtl ? "حفظ PDF" : "Save PDF")}
        </button>
        <button type="submit" value="print" disabled={!logo || saving}><UIIcon name="printer"/>{t.printOrder}</button>
        <button type="reset" disabled={saving}>{rtl ? "مسح" : "Clear"}</button>
      </footer>
    </form>
    <figure>
      <figcaption>{previewTitle}<span dir="ltr">{rtl ? "4 × 6 بوصات" : "4 × 6 in"}</span></figcaption>
      <canvas ref={preview} width="768" height="1152" role="img" aria-label={previewTitle}/>
    </figure>
  </section>;
}
