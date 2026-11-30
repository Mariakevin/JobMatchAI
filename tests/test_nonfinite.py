import json
import unittest

from fastapi.testclient import TestClient
from pydantic import ValidationError

from api.eligibility_engine import _to_float, evaluate_single_condition
from api.fit_scorer import _to_monthly, calculate_practical_fit
from api.internship_parser import extract_duration_and_hours, parse_internship
from api.main import app
from api.models import (
    ConditionStatus,
    EducationItem,
    EligibilityCondition,
    StudentPreferences,
    StudentProfile,
    WorkMode,
)
from api.resume_parser import parse_resume


def _marks_condition(min_value, scale):
    return EligibilityCondition(
        condition_id="marks",
        condition_type="marks",
        operator=">=",
        value={"min_value": min_value, "scale": scale},
    )


def _profile_with_candidate_marks(cgpa, scale):
    # The API boundary rejects non-finite values; assignment here simulates a
    # value that bypassed it and reached the engine, which must still be safe.
    education = EducationItem(cgpa=7.5, cgpa_scale=10.0)
    education.cgpa = cgpa
    education.cgpa_scale = scale
    return StudentProfile(education=[education])


class NonFiniteCoercionTests(unittest.TestCase):
    def test_to_float_rejects_non_finite_values(self):
        for value in ("nan", "inf", "-inf", "1e999", float("nan"), float("inf")):
            with self.subTest(value=value):
                self.assertIsNone(_to_float(value))

    def test_to_float_keeps_finite_numbers_and_rejects_bools(self):
        self.assertEqual(_to_float("3.5"), 3.5)
        self.assertEqual(_to_float(3), 3.0)
        self.assertIsNone(_to_float(True))

    def test_education_item_rejects_non_finite_cgpa(self):
        for kwargs in (
            {"cgpa": float("nan")},
            {"cgpa": float("inf")},
            {"cgpa": 4.0, "cgpa_scale": float("nan")},
            {"cgpa": 4.0, "cgpa_scale": float("inf")},
        ):
            with self.subTest(kwargs=kwargs):
                with self.assertRaises(ValidationError):
                    EducationItem(**kwargs)

    def test_education_item_accepts_missing_scale(self):
        item = EducationItem(cgpa=8.5, cgpa_scale=None)
        self.assertEqual(item.cgpa, 8.5)
        self.assertIsNone(item.cgpa_scale)

    def test_api_rejects_non_finite_cgpa_with_422(self):
        client = TestClient(app)
        template = (
            '{"profile":{"education":[%s]},'
            '"internships":[{"title":"Intern","description":"Python intern"}]}'
        )
        for education_json in (
            '{"cgpa": NaN}',
            '{"cgpa": 4.0, "cgpa_scale": Infinity}',
        ):
            with self.subTest(education=education_json):
                response = client.post(
                    "/api/match",
                    content=template % education_json,
                    headers={"content-type": "application/json"},
                )
                self.assertEqual(response.status_code, 422)

    def test_non_finite_candidate_marks_are_unknown(self):
        condition = _marks_condition(7.0, 10.0)
        for cgpa, scale in (
            (float("nan"), 10.0),
            (float("inf"), 10.0),
            (8.0, float("nan")),
            (8.0, float("inf")),
        ):
            with self.subTest(cgpa=cgpa, scale=scale):
                profile = _profile_with_candidate_marks(cgpa, scale)
                result = evaluate_single_condition(condition, profile)
                self.assertEqual(result.status, ConditionStatus.UNKNOWN)
                self.assertIn("manual confirmation", result.reason.lower())
                self.assertIn("interpreted reliably", result.reason.lower())

    def test_missing_candidate_scale_is_unknown(self):
        profile = _profile_with_candidate_marks(8.0, None)
        result = evaluate_single_condition(_marks_condition(7.0, 10.0), profile)
        self.assertEqual(result.status, ConditionStatus.UNKNOWN)
        self.assertIn("grading scale", result.reason.lower())
        self.assertIn("not reported", result.reason.lower())

    def test_non_finite_required_marks_are_unknown(self):
        profile = _profile_with_candidate_marks(8.0, 10.0)
        for min_value, scale in (
            (float("nan"), 10.0),
            (float("inf"), 10.0),
            (7.0, float("nan")),
            (7.0, float("inf")),
        ):
            with self.subTest(min_value=min_value, scale=scale):
                # The API boundary rejects these; assignment simulates a value
                # that bypassed it and reached the engine.
                condition = _marks_condition(7.0, 10.0)
                condition.value = {"min_value": min_value, "scale": scale}
                result = evaluate_single_condition(condition, profile)
                self.assertEqual(result.status, ConditionStatus.UNKNOWN)
                self.assertIn("interpreted reliably", result.reason.lower())

    def test_bare_resume_cgpa_does_not_infer_scale(self):
        profile = parse_resume("Education\nB.Tech in Computer Science\nCGPA: 8.5")
        self.assertEqual(profile.education[0].cgpa, 8.5)
        self.assertIsNone(profile.education[0].cgpa_scale)

        result = evaluate_single_condition(_marks_condition(7.0, 10.0), profile)
        self.assertEqual(result.status, ConditionStatus.UNKNOWN)


class StipendNonFiniteTests(unittest.TestCase):
    def test_to_monthly_rejects_non_finite_amounts(self):
        for amount in (float("nan"), float("inf"), "-inf", "1e999"):
            with self.subTest(amount=amount):
                self.assertIsNone(_to_monthly(amount, "monthly", None))

    def test_nan_stipend_leaves_match_unknown(self):
        profile = StudentProfile(
            preferences=StudentPreferences(
                minimum_stipend=1000.0,
                stipend_currency="USD",
                stipend_period="monthly",
            )
        )
        fit, _ = calculate_practical_fit(
            profile,
            WorkMode.ANY,
            "",
            stipend_amount=float("nan"),
            stipend_period="monthly",
        )
        self.assertIsNone(fit.stipend_match)

    def test_unpaid_preference_tristate(self):
        fit, score = calculate_practical_fit(
            StudentProfile(preferences=StudentPreferences()),
            WorkMode.ANY,
            "",
            is_unpaid=True,
        )
        self.assertIsNone(fit.stipend_match)
        self.assertIsNone(score)
        self.assertTrue(
            any("No unpaid preference specified." in d for d in fit.details)
        )

        fit_yes, _ = calculate_practical_fit(
            StudentProfile(preferences=StudentPreferences(unpaid_acceptable=True)),
            WorkMode.ANY,
            "",
            is_unpaid=True,
        )
        self.assertIs(fit_yes.stipend_match, True)

        fit_no, _ = calculate_practical_fit(
            StudentProfile(preferences=StudentPreferences(unpaid_acceptable=False)),
            WorkMode.ANY,
            "",
            is_unpaid=True,
        )
        self.assertIs(fit_no.stipend_match, False)


class NonFiniteRequestPayloadTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def _post_internship(self, internship_fields):
        body = (
            '{"profile":{"education":[]},"internships":['
            '{"id":"i","title":"T","company":"C","description":"Role"%s}]}'
            % internship_fields
        )
        return self.client.post(
            "/api/match",
            content=body,
            headers={"content-type": "application/json"},
        )

    def test_duration_months_nan_returns_serializable_422(self):
        response = self._post_internship(',"duration_months": NaN')
        self.assertEqual(response.status_code, 422)
        json.dumps(response.json(), allow_nan=False)

    def test_stipend_amount_nan_returns_422(self):
        response = self._post_internship(',"stipend_amount": NaN')
        self.assertEqual(response.status_code, 422)

    def test_preferences_minimum_stipend_nan_returns_422(self):
        body = (
            '{"profile":{"education":[],'
            '"preferences":{"minimum_stipend": NaN}},'
            '"internships":[{"id":"i","title":"T","description":"Role"}]}'
        )
        response = self.client.post(
            "/api/match",
            content=body,
            headers={"content-type": "application/json"},
        )
        self.assertEqual(response.status_code, 422)

    def test_condition_value_nan_returns_serializable_422(self):
        response = self._post_internship(
            ',"eligibility_conditions":[{"condition_id":"marks",'
            '"condition_type":"marks","operator":">=","value": NaN}]'
        )
        self.assertEqual(response.status_code, 422)
        json.dumps(response.json(), allow_nan=False)

    def test_condition_value_with_infinite_scale_returns_422(self):
        response = self._post_internship(
            ',"eligibility_conditions":[{"condition_id":"marks",'
            '"condition_type":"marks","operator":">=",'
            '"value": {"min_value": 3.5, "scale": Infinity}}]'
        )
        self.assertEqual(response.status_code, 422)
        json.dumps(response.json(), allow_nan=False)

    def test_valid_marks_condition_returns_200(self):
        response = self._post_internship(
            ',"eligibility_conditions":[{"condition_id":"marks",'
            '"condition_type":"marks","operator":">=",'
            '"value": {"min_value": 3.5, "scale": 10}}]'
        )
        self.assertEqual(response.status_code, 200)

    def test_education_cgpa_nan_still_returns_422(self):
        body = (
            '{"profile":{"education":[{"cgpa": NaN}]},'
            '"internships":[{"title":"Intern","description":"Python intern"}]}'
        )
        response = self.client.post(
            "/api/match",
            content=body,
            headers={"content-type": "application/json"},
        )
        self.assertEqual(response.status_code, 422)


class NeutralPreferencesTests(unittest.TestCase):
    def test_default_preferences_do_not_assume_work_mode(self):
        prefs = StudentPreferences()
        self.assertEqual(prefs.preferred_work_modes, [])
        self.assertIsNone(prefs.available_hours_per_week)
        self.assertIsNone(prefs.preferred_duration_months)
        self.assertIsNone(prefs.unpaid_acceptable)

        fit, _ = calculate_practical_fit(
            StudentProfile(preferences=prefs),
            WorkMode.ONSITE,
            "",
        )
        self.assertIsNone(fit.work_mode_match)


class DurationContextTests(unittest.TestCase):
    def test_experience_is_not_internship_duration(self):
        text = "Internship duration 3 months. Requires 2 months experience."
        self.assertEqual(extract_duration_and_hours(text)[0], 3)
        internship = parse_internship(title="Intern", description=text)
        self.assertEqual(internship.duration_months, 3)
        self.assertFalse(internship.has_contradictions)

    def test_notice_period_is_not_internship_duration(self):
        text = "3-month internship. Notice period 1 month."
        self.assertEqual(extract_duration_and_hours(text)[0], 3)
        internship = parse_internship(title="Intern", description=text)
        self.assertEqual(internship.duration_months, 3)
        self.assertFalse(internship.has_contradictions)

    def test_internship_experience_is_not_internship_duration(self):
        text = "6 months internship experience. Duration 3 months."
        self.assertEqual(extract_duration_and_hours(text)[0], 3)
        internship = parse_internship(title="Intern", description=text)
        self.assertEqual(internship.duration_months, 3)
        self.assertFalse(internship.has_contradictions)

    def test_probation_is_not_internship_duration(self):
        text = "2 months probation then internship."
        self.assertIsNone(extract_duration_and_hours(text)[0])
        internship = parse_internship(title="Intern", description=text)
        self.assertIsNone(internship.duration_months)
        self.assertFalse(internship.has_contradictions)

    def test_contract_terms_are_not_internship_duration(self):
        text = "2 month contract."
        self.assertIsNone(extract_duration_and_hours(text)[0])
        internship = parse_internship(title="Intern", description=text)
        self.assertIsNone(internship.duration_months)
        self.assertFalse(internship.has_contradictions)

    def test_two_accepted_duration_claims_still_contradict(self):
        text = "Duration 3 months. Internship duration 6 months."
        self.assertEqual(extract_duration_and_hours(text)[0], 3)
        internship = parse_internship(title="Intern", description=text)
        self.assertTrue(internship.has_contradictions)
        self.assertTrue(
            any(
                "duration" in detail.lower()
                for detail in internship.contradiction_details
            )
        )

    def test_range_upper_bound_and_week_conversion_preserved(self):
        self.assertEqual(extract_duration_and_hours("2-3 months internship")[0], 3)
        self.assertEqual(extract_duration_and_hours("8 weeks internship")[0], 2)


if __name__ == "__main__":
    unittest.main()
