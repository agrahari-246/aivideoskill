"""Functions for tracking poker hands and assorted card tasks.

Python list documentation: https://docs.python.org/3/tutorial/datastructures.html
"""


def get_rounds(number):
   return [number,number+1,number+2]

def concatenate_rounds(rounds_1, rounds_2):
    return rounds_1+rounds_2

def list_contains_round(rounds, number):
    if number in rounds:
        return True
    else:
        return False


def card_average(hand):
    return sum(hand)/len(hand)


def approx_average_is_average(hand):
    average = sum(hand) / len(hand)
    first_last_avg = (hand[0] + hand[-1]) / 2
    median = hand[len(hand) // 2]

    return first_last_avg == average or median == average


def average_even_is_average_odd(hand):
    i,j,k = 0,0,0
    sum_even,sum_odd = 0,0
    while i < len(hand):
        if i % 2 == 0:
            sum_even = sum_even + hand[i]
            j = j+1
        else:
            sum_odd = sum_odd + hand[i]
            k = k+1
        i = i+1

    avg_even,avg_odd = sum_even/(j),sum_odd/(k)

    return avg_even == avg_odd


def maybe_double_last(hand):
    if hand[-1]==11:
        hand[-1]=hand[-1]*2
        return hand
    else:
        return hand
