from django.contrib.auth.decorators import login_required
from django.db.models import Case, When, Count, IntegerField
from django.shortcuts import render
from django.utils.dateparse import parse_date

from base.models import Lexicon
from lib.response import bad_request, response
from wordwalls.models import (
    DailyChallengeName,
    DailyChallenge,
    DailyChallengeLeaderboard,
    DailyChallengeLeaderboardEntry,
    Medal,
    User,
)
from django.http import JsonResponse
from django.core.exceptions import ValidationError
from datetime import datetime


# If not logged in, will ask user to log in and forward back to the main url
@login_required
def main(request):
    return render(request, "wordwalls/stats.html")


def parse_stats_date(value):
    """Parse an optional YYYY-MM-DD date; raise ValueError if it isn't one."""
    if not value:
        return None
    parsed = parse_date(value)
    if parsed is None:
        raise ValueError
    return parsed


@login_required
def get_stats(request, lexicon, type_of_challenge_id):
    try:
        start_date = parse_stats_date(request.GET.get("start_date"))
        end_date = parse_stats_date(request.GET.get("end_date"))
    except ValueError:
        return bad_request("Dates must be valid and in YYYY-MM-DD format.")
    lexicon = Lexicon.objects.get(id=lexicon)

    american_lexica = ["OWL2", "America", "NWL18", "NWL20", "NWL23"]
    world_english_lexica = ["CSW12", "CSW15", "CSW19", "CSW21", "CSW24"]
    polish_lexica = [
        "OSPS40",
        "OSPS41",
        "OSPS42",
        "OSPS44",
        "OSPS46",
        "OSPS48",
        "OSPS49",
        "OSPS50",
        "OSPS51",
        "OSPS52",
    ]
    french_lexica = ["FRA20", "FRA24"]
    german_lexica = ["Deutsch", "RD29"]

    if lexicon.lexiconName in american_lexica:
        lexica = american_lexica
    elif lexicon.lexiconName in world_english_lexica:
        lexica = world_english_lexica
    elif lexicon.lexiconName in polish_lexica:
        lexica = polish_lexica
    elif lexicon.lexiconName in french_lexica:
        lexica = french_lexica
    elif lexicon.lexiconName in german_lexica:
        lexica = german_lexica
    else:
        lexica = [lexicon.lexiconName]

    name = DailyChallengeName.objects.get(id=type_of_challenge_id)
    challenges = DailyChallenge.objects.filter(
        name=name, lexicon__lexiconName__in=lexica
    )

    # Validate and parse dates
    try:
        if start_date:
            start_date = datetime.strptime(start_date, "%Y-%m-%d").date()
        if end_date:
            end_date = datetime.strptime(end_date, "%Y-%m-%d").date()
    except ValueError:
        return JsonResponse(
            {"error": "Invalid date format. Dates must be in YYYY-MM-DD format."},
            status=400,
        )

    if not start_date and not end_date:
        pass

    elif not start_date:
        challenges = challenges.filter(date__lte=end_date)

    elif not end_date:
        challenges = challenges.filter(date__gte=start_date)

    else:
        challenges = challenges.filter(date__range=(start_date, end_date))

    leaderboards = DailyChallengeLeaderboard.objects.filter(challenge__in=challenges)
    entries = DailyChallengeLeaderboardEntry.objects.filter(
        user=request.user, board__in=leaderboards
    )

    info_we_want = []

    for entry in entries:
        entry_info = {}
        entry_info["Score"] = entry.score
        entry_info["maxScore"] = entry.board.maxScore
        entry_info["timeRemaining"] = entry.timeRemaining
        entry_info["maxTime"] = entry.board.challenge.seconds
        entry_info["Date"] = entry.board.challenge.date.strftime("%Y-%m-%d")
        info_we_want.append(entry_info)

    return response(info_we_want)


@login_required
def leaderboard(request):
    return render(request, "wordwalls/leaderboard.html")


@login_required
def get_medals(request):
    users_medals_totals = []
    users = (
        User.objects.only("username")
        .annotate(
            num_medals=Count("medal"),
            num_platinum=Count(
                Case(
                    When(medal__medal_type=Medal.TYPE_PLATINUM, then=1),
                    output_field=IntegerField(),
                )
            ),
            num_goldstar=Count(
                Case(
                    When(medal__medal_type=Medal.TYPE_GOLD_STAR, then=1),
                    output_field=IntegerField(),
                )
            ),
            num_gold=Count(
                Case(
                    When(medal__medal_type=Medal.TYPE_GOLD, then=1),
                    output_field=IntegerField(),
                )
            ),
            num_silver=Count(
                Case(
                    When(medal__medal_type=Medal.TYPE_SILVER, then=1),
                    output_field=IntegerField(),
                )
            ),
            num_bronze=Count(
                Case(
                    When(medal__medal_type=Medal.TYPE_BRONZE, then=1),
                    output_field=IntegerField(),
                )
            ),
        )
        .order_by("-num_medals")[:10]
    )

    for user in users:
        user_info = {
            "name": user.username,
            "GoldStar": user.num_goldstar,
            "Bronze": user.num_bronze,
            "Silver": user.num_silver,
            "Gold": user.num_gold,
            "Platinum": user.num_platinum,
            "total": user.num_medals,
        }
        users_medals_totals.append(user_info)

    return response(list(reversed(users_medals_totals)))
