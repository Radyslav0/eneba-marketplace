<?php

namespace App\Enum;

enum OrderStatus: string
{
    /** Created with server-calculated prices, waiting for (simulated) payment */
    case Pending = 'pending';
    case Paid = 'paid';
    /** Could not be fulfilled (e.g. stock ran out before payment) */
    case Failed = 'failed';
}
