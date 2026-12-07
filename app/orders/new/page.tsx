"use client";
import { useLanguage } from "@/lib/language";
import OrderForm from "@/components/orders/OrderForm";
export default function NewOrderPage(){const { t } = useLanguage(); return <div className="space-y-5"><h1 className="font-serif text-3xl font-semibold">{t("New order")}</h1><OrderForm/></div>;}
