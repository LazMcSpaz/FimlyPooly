# 0004: History is a coded record; words come from tables
Status: inherited · Date: 2026-12-18

## Decision
Everything that happens is written with `fact({ verb, ... })` as a coded entry. words.js and words_more.js turn each verb into one plain line. The checks and the games read the coded record, not the text.

## Why (plain English)
Games, checks and the storyteller all need the same events in a form they can count and search. Keeping the wording in tables means the words can improve without changing the history.

## What we gave up
Hand-written prose per event.

## Rule for agents
Every new verb gets a line in words.js or words_more.js in the same change. One plain line per verb, no prose devices. Text must never contradict the coded entry.
