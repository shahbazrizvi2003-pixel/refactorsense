# PY-Q04 BAD: unused imports

import os        # used
import sys       # unused — PY-Q04
import json      # unused — PY-Q04
import re        # unused — PY-Q04

def get_path():
    return os.getcwd()   # only os is used
