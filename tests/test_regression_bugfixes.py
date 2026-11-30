import unittest

from api.eligibility_engine import evaluate_eligibility
from api.internship_parser import parse_internship
from api.models import (
    ConditionStatus,
    EducationItem,
    OverallEligibility,
    StudentProfile,
)
from api.resume_parser import parse_resume


def _cgpa_profile(
    cgpa=8.5,
    scale=10.0,
    degree="B.Tech",
    discipline="Computer Science",
):
    return StudentProfile(
        education=[
            EducationItem(
                degree=degree,
                discipline=discipline,
                cgpa=cgpa,
                cgpa_scale=scale,
            )
        ]
    )


def _marks_eval(eligibility):
    marks = [c for c in eligibility.conditions if c.condition_type == "marks"]
    assert len(marks) == 1, f"expected exactly one marks evaluation, got {marks}"
    return marks[0]


def _parse_marks_scale(description):
    internship = parse_internship(title="Intern", description=description)
    marks = [
        c for c in internship.eligibility_conditions if c.condition_type == "marks"
    ]
    assert len(marks) == 1, f"expected exactly one marks condition, got {marks}"
    return marks[0]


class AmbiguousCgpaScaleTests(unittest.TestCase):
    """Bug 1: ambiguous CGPA scale must never silently become a hard FAIL."""

    def test_ambiguous_cgpa_needs_confirmation_not_not_eligible(self):
        # a) no explicit scale + value <= 4.0 -> UNKNOWN, never NOT_ELIGIBLE
        internship = parse_internship(title="Intern", description="Minimum CGPA of 3.5")
        condition = _parse_marks_scale("Minimum CGPA of 3.5")
        self.assertIsNone(condition.value["scale"])

        res = evaluate_eligibility(internship.eligibility_conditions, _cgpa_profile())
        self.assertEqual(res.status, OverallEligibility.NEEDS_CONFIRMATION)
        self.assertNotEqual(res.status, OverallEligibility.NOT_ELIGIBLE)
        marks = _marks_eval(res)
        self.assertEqual(marks.status, ConditionStatus.UNKNOWN)
        self.assertIn("grading scale", marks.reason.lower())

    def test_explicit_4_0_scale_keeps_fail(self):
        # b) explicit 3.5/4.0 + 8.5/10 (85% < 87.5%) -> NOT_ELIGIBLE
        internship = parse_internship(
            title="Intern", description="Minimum CGPA of 3.5/4.0"
        )
        condition = _parse_marks_scale("Minimum CGPA of 3.5/4.0")
        self.assertEqual(condition.value["scale"], 4.0)

        res = evaluate_eligibility(internship.eligibility_conditions, _cgpa_profile())
        self.assertEqual(res.status, OverallEligibility.NOT_ELIGIBLE)
        self.assertEqual(_marks_eval(res).status, ConditionStatus.FAIL)

    def test_minimum_7_0_infers_10_scale_and_passes(self):
        # c) no explicit scale + value > 4.0 -> infer 10.0; 8.5/10 >= 7.0/10
        internship = parse_internship(title="Intern", description="Minimum CGPA of 7.0")
        condition = _parse_marks_scale("Minimum CGPA of 7.0")
        self.assertEqual(condition.value["scale"], 10.0)

        res = evaluate_eligibility(internship.eligibility_conditions, _cgpa_profile())
        self.assertEqual(res.status, OverallEligibility.ELIGIBLE)
        self.assertEqual(_marks_eval(res).status, ConditionStatus.PASS)

    def test_minimum_85_percent_passes(self):
        # d) explicit percentage -> scale 100; 8.5/10 = 85% >= 85%
        internship = parse_internship(title="Intern", description="Minimum 85%")
        condition = _parse_marks_scale("Minimum 85%")
        self.assertEqual(condition.value["scale"], 100.0)

        res = evaluate_eligibility(internship.eligibility_conditions, _cgpa_profile())
        self.assertEqual(res.status, OverallEligibility.ELIGIBLE)
        self.assertEqual(_marks_eval(res).status, ConditionStatus.PASS)

    def test_ambiguous_scale_keeps_pass_fail_for_explicit_scales_only(self):
        # no explicit scale + value > 10 -> infer 100
        condition = _parse_marks_scale("Minimum marks of 85")
        self.assertEqual(condition.value["scale"], 100.0)
        # no explicit scale + value > 4.0 and <= 10.0 -> infer 10.0
        condition = _parse_marks_scale("Minimum CGPA of 8.0")
        self.assertEqual(condition.value["scale"], 10.0)
        # no explicit scale + ambiguous value <= 4.0 -> None
        condition = _parse_marks_scale("Minimum GPA of 3.0")
        self.assertIsNone(condition.value["scale"])


class MultiDegreeResumeTests(unittest.TestCase):
    """Bug 2: multi-degree resumes must not collapse to the first degree."""

    RESUME_BTECH_MTECH = (
        "Education\n"
        "B.Tech in Computer Science, XYZ University, CGPA 8.5\n"
        "M.Tech in Computer Science, ABC University, CGPA 9.0\n"
        "Skills\n"
        "Python"
    )
    RESUME_MTECH_ONLY = (
        "Education\n"
        "M.Tech in Computer Science, ABC University, CGPA 9.0\n"
        "Skills\n"
        "Python"
    )
    RESUME_BTECH_ONLY = (
        "Education\n"
        "B.Tech in Computer Science, XYZ University, CGPA 8.5\n"
        "Skills\n"
        "Python"
    )

    def _eligibility(self, resume_text, description):
        profile = parse_resume(resume_text)
        internship = parse_internship(title="Intern", description=description)
        return evaluate_eligibility(internship.eligibility_conditions, profile)

    def test_all_distinct_degrees_parsed_source_order_shared_fields(self):
        profile = parse_resume(self.RESUME_BTECH_MTECH)
        self.assertEqual([e.degree for e in profile.education], ["B.Tech", "M.Tech"])
        self.assertEqual(
            [e.level for e in profile.education], ["undergraduate", "postgraduate"]
        )
        # shared discipline/CGPA/semester/year/graduation/enrolment
        self.assertEqual(
            {e.discipline for e in profile.education}, {"Computer Science"}
        )
        self.assertEqual(len({e.cgpa for e in profile.education}), 1)
        self.assertEqual(len({e.cgpa_scale for e in profile.education}), 1)
        self.assertEqual(len({e.current_semester for e in profile.education}), 1)
        self.assertEqual(len({e.current_year for e in profile.education}), 1)
        self.assertEqual(len({e.graduation_date for e in profile.education}), 1)
        self.assertEqual(len({e.enrolment_status for e in profile.education}), 1)

    def test_source_order_preserved_and_canonical_dedupe(self):
        profile = parse_resume(
            "Education\n"
            "M.Tech in Computer Science, ABC, 2022\n"
            "B.Tech in Computer Science, XYZ, 2020\n"
        )
        self.assertEqual([e.degree for e in profile.education], ["M.Tech", "B.Tech"])

        profile = parse_resume(
            "Education\n"
            "B.Tech in Computer Science, XYZ, 2020\n"
            "Bachelor of Technology, XYZ, 2020\n"
            "M.Tech in Computer Science, ABC, 2022\n"
        )
        self.assertEqual([e.degree for e in profile.education], ["B.Tech", "M.Tech"])

    def test_btech_mtech_vs_mtech_only_requirement_eligible(self):
        res = self._eligibility(self.RESUME_BTECH_MTECH, "Degree: M.Tech only.")
        self.assertEqual(res.status, OverallEligibility.ELIGIBLE)

    def test_btech_mtech_vs_btech_requirement_eligible(self):
        res = self._eligibility(self.RESUME_BTECH_MTECH, "Degree: B.Tech only.")
        self.assertEqual(res.status, OverallEligibility.ELIGIBLE)

    def test_mtech_only_baseline_still_eligible(self):
        res = self._eligibility(self.RESUME_MTECH_ONLY, "Degree: M.Tech only.")
        self.assertEqual(res.status, OverallEligibility.ELIGIBLE)

    def test_best_entry_cgpa_wins(self):
        profile = StudentProfile(
            education=[
                EducationItem(
                    degree="B.Tech",
                    discipline="Computer Science",
                    cgpa=8.5,
                    cgpa_scale=10.0,
                ),
                EducationItem(
                    degree="M.Tech",
                    level="postgraduate",
                    discipline="Computer Science",
                    cgpa=9.4,
                    cgpa_scale=10.0,
                ),
            ]
        )
        internship = parse_internship(
            title="Intern", description="Degree: M.Tech. Minimum CGPA of 8.8/10."
        )
        res = evaluate_eligibility(internship.eligibility_conditions, profile)
        self.assertEqual(res.status, OverallEligibility.ELIGIBLE)
        marks = _marks_eval(res)
        self.assertEqual(marks.status, ConditionStatus.PASS)
        self.assertEqual(marks.actual, "9.4/10.0")

    def test_no_single_degree_regression(self):
        profile = parse_resume(self.RESUME_BTECH_ONLY)
        self.assertEqual(len(profile.education), 1)
        self.assertEqual(profile.education[0].degree, "B.Tech")
        # The resume states a bare "CGPA 8.5" with no grading scale, so the
        # scale is left unknown instead of being inferred from magnitude.
        self.assertIsNone(profile.education[0].cgpa_scale)
        res = self._eligibility(
            self.RESUME_BTECH_ONLY,
            "Degree: B.Tech in Computer Science. Minimum CGPA of 8.0.",
        )
        self.assertEqual(res.status, OverallEligibility.NEEDS_CONFIRMATION)
        marks = _marks_eval(res)
        self.assertEqual(marks.status, ConditionStatus.UNKNOWN)
        self.assertIn("grading scale", marks.reason.lower())

    def test_no_degree_but_discipline_or_cgpa_keeps_one_item(self):
        profile = parse_resume("Education\nComputer Science\nCGPA: 8.5/10")
        self.assertEqual(len(profile.education), 1)
        self.assertEqual(profile.education[0].degree, "")
        self.assertEqual(profile.education[0].discipline, "Computer Science")
        self.assertEqual(profile.education[0].cgpa, 8.5)


if __name__ == "__main__":
    unittest.main()
