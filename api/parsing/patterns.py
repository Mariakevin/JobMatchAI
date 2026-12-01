from __future__ import annotations

import re

EXCLUDED_STIPEND_CONTEXT = re.compile(
    r"(?i)\b(?:fee|deposit|registration|application|processing|"
    r"training|security|equipment|insurance)\b"
)

# Currency markers before or after an amount.
CURRENCY_TOKEN = r"(?:\$|₹|€|£|\b(?:usd|inr|eur|gbp|rs\.?|rupees?|pounds?)\b)"
CURRENCY_POST_TOKEN = r"(?:\b(?:usd|inr|eur|gbp|rs\.?|rupees?|pounds?)\b)"
NUMBER_TOKEN = r"[0-9][0-9,]*(?:\.[0-9]+)?"
RANGE_SEPARATOR = r"(?:-|\u2013|\u2014|\bto\b|\bthrough\b)"

RANGE_PATTERN = re.compile(
    r"(?P<cur_pre1>" + CURRENCY_TOKEN + r")?\s*"
    r"(?P<num1>" + NUMBER_TOKEN + r")(?P<k1>[kK])?"
    r"\s*" + RANGE_SEPARATOR + r"\s*"
    r"(?P<cur_pre2>" + CURRENCY_TOKEN + r")?\s*"
    r"(?P<num2>" + NUMBER_TOKEN + r")(?P<k2>[kK])?"
    r"\s*(?P<cur_post>" + CURRENCY_POST_TOKEN + r")?",
    re.IGNORECASE,
)

AMOUNT_PATTERN = re.compile(
    r"(?P<cur_pre>" + CURRENCY_TOKEN + r")?\s*"
    r"(?P<num>" + NUMBER_TOKEN + r")(?P<k>[kK])?"
    r"\s*(?P<cur_post>" + CURRENCY_POST_TOKEN + r")?",
    re.IGNORECASE,
)

STIPEND_NAMING_PATTERN = re.compile(r"(?i)\b(?:stipend|salary|pay)\b")

PERIOD_HOUR_RE = re.compile(
    r"(?i)(?:per|/|-)\s*(?:hour|hr)\b|\bhourly\b|\bper\s+hour\b"
)
PERIOD_WEEK_RE = re.compile(
    r"(?i)(?:per|/|-)\s*(?:week|wk)\b|\bweekly\b|\bper\s+week\b|\b(?:a|each)\s+week\b"
)
PERIOD_YEAR_RE = re.compile(
    r"(?i)(?:per|/|-)\s*(?:year|yr)\b|\byearly\b|\bannually\b|\bper\s+year\b|\b(?:a|each)\s+year\b"
)
PERIOD_TOTAL_RE = re.compile(
    r"(?i)(?:per|/|-)\s*(?:total|lump)\b|\btotal\b|\blump\s+sum\b"
)
PERIOD_MONTH_RE = re.compile(
    r"(?i)(?:per|/|-)\s*(?:month|mo)\b|\bmonthly\b|\bper\s+month\b|\b(?:a|each)\s+month\b"
)

YEAR_RANGE_MIN = 1900
YEAR_RANGE_MAX = 2100
